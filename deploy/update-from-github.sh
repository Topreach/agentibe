#!/usr/bin/env bash
# Deploy a pinned GitHub main commit to the existing PostgreSQL web/worker setup.
set -Eeuo pipefail
umask 022

[[ "$EUID" -eq 0 ]] || { echo 'Run this updater with sudo bash.' >&2; exit 1; }
commit="${1:?Supply the full commit ID to deploy}"
[[ "$commit" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]] || { echo 'A full commit ID is required.' >&2; exit 1; }
repo=/opt/agentibe
services=(agentibe-shared-web.service agentibe-shared-worker.service)
id agentibe >/dev/null
test -r /etc/agentibe/shared.env
cd "$repo"
git fetch origin main
git merge-base --is-ancestor "$commit" origin/main

install -d -m 755 /opt/agentibe-releases
release=$(mktemp -d "/opt/agentibe-releases/${commit}-XXXXXX")
chmod 755 "$release"
git archive "$commit" | tar -x -C "$release"
cd "$release"
node -e 'const [major,minor]=process.versions.node.split(".").map(Number);if(major<22||(major===22&&minor<16))throw Error("Node 22.16 or newer is required")'
npm ci --omit=dev --ignore-scripts
node --check scripts/shared-server.mjs
node --check scripts/dev-server.mjs
node --check backend/src/static-delivery.mjs
test -s public/media/agentibe-overview-v2.mp4
test -s public/media/agentibe-overview-en-v2.vtt
printf '%s\n' "$commit" > RELEASE-COMMIT
chown -R agentibe:agentibe "$release"

# Preserve the exact previous release overrides before changing either service.
install -d -m 700 /var/backups/agentibe
state=$(mktemp -d /var/backups/agentibe/deploy-XXXXXXXX)
chmod 700 "$state"
for service in "${services[@]}"; do
  systemctl cat "$service" > "$state/$service.before.txt"
  override="/etc/systemd/system/$service.d/99-agentibe-release.conf"
  if [[ -e "$override" ]]; then
    cp -a -- "$override" "$state/$service.override"
  else
    touch "$state/$service.absent"
  fi
done

switched=0
restore_previous(){
  code=$?
  trap - ERR
  if [[ "$switched" -eq 1 ]]; then
    set +e
    echo 'Update checks failed; restoring the previous service configuration.' >&2
    for service in "${services[@]}"; do
      override="/etc/systemd/system/$service.d/99-agentibe-release.conf"
      if [[ -f "$state/$service.absent" ]]; then
        rm -f -- "$override"
      else
        cp -a -- "$state/$service.override" "$override"
      fi
    done
    if systemctl daemon-reload && systemctl restart "${services[@]}"; then
      echo 'Previous service configuration restored. Check service readiness.' >&2
    else
      echo "Rollback needs attention. Saved configuration: $state" >&2
    fi
  fi
  exit "$code"
}
trap restore_previous ERR
switched=1
for service in "${services[@]}"; do
  install -d -m 755 "/etc/systemd/system/$service.d"
  cat > "/etc/systemd/system/$service.d/99-agentibe-release.conf" <<EOF
[Service]
WorkingDirectory=$release
ExecStart=
ExecStart=/usr/bin/node $release/scripts/shared-server.mjs
EOF
done
systemctl daemon-reload
for service in "${services[@]}"; do
  test "$(systemctl show "$service" -p WorkingDirectory --value)" = "$release"
  systemctl show "$service" -p ExecStart --value | grep -Fq -- "$release/scripts/shared-server.mjs"
done
systemctl restart "${services[@]}"

ready=0
for ((attempt=1; attempt<=60; attempt++)); do
  if curl -fsS --max-time 3 http://127.0.0.1:4173/health/ready -o "$state/readiness.json" 2>/dev/null &&
     grep -Eq '"status"[[:space:]]*:[[:space:]]*"ready"' "$state/readiness.json"; then
    ready=1
    break
  fi
  sleep 1
done
test "$ready" -eq 1
for service in "${services[@]}"; do systemctl is-active --quiet "$service"; done
media_status=$(curl -sS --max-time 15 -H 'Range: bytes=0-15' -o "$state/media-probe.bin" -w '%{http_code}' http://127.0.0.1:4173/media/agentibe-overview-v2.mp4)
test "$media_status" = 206
trap - ERR
cat "$state/readiness.json"
printf '\nUpdated commit: %s\nRelease: %s\nPrevious configuration: %s\n' "$commit" "$release" "$state"
