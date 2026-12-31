#!/usr/bin/env bash
# Reviewed schema-v5 deployment; derived from docs/deploy-supplier-mfa-v5.md.
set -Eeuo pipefail
[[ "$EUID" -eq 0 ]] || { echo 'Run this updater with sudo bash.' >&2; exit 1; }
umask 022
commit="${1:?Supply the full reviewed GitHub commit}"
[[ "$commit" =~ ^([a-f0-9]{40}|[a-f0-9]{64})$ ]] || { echo 'Set the reviewed commit first.' >&2; exit 1; }
release="/opt/agentibe-releases/$commit"
services=(agentibe-shared-web.service agentibe-shared-worker.service)
cd /opt/agentibe
git fetch origin main
git merge-base --is-ancestor "$commit" origin/main
[ ! -e "$release" ] || { echo 'Release directory already exists. Inspect it before retrying.' >&2; exit 1; }
install -d -m 755 "$release"
git archive "$commit" | tar -x -C "$release"
cd "$release"
npm ci --omit=dev --ignore-scripts --no-audit --no-fund
node --check scripts/shared-server.mjs
node scripts/shared-backup.mjs
state=$(mktemp -d /var/backups/agentibe/reviewed-deploy-config-XXXXXXXX)
chmod 700 "$state"
for service in "${services[@]}"; do
  override="/etc/systemd/system/$service.d/99-agentibe-release.conf"
  install -d -m 755 "$(dirname "$override")"
  [ ! -L "$override" ] || { echo "Unexpected override symlink: $override" >&2; exit 1; }
  if [ -e "$override" ]; then cp -p -- "$override" "$state/$service"; fi
done

systemctl stop "${services[@]}"
if ! env -i PATH=/usr/bin:/bin /usr/bin/node --env-file=/etc/agentibe/shared.env scripts/shared-operations.mjs schema; then
  echo 'Migration failed. Attempting the unchanged service configuration; verify readiness.' >&2
  systemctl start "${services[@]}" || true
  exit 1
fi

# From this point, schema 5 requires an MFA-compatible release.
chown -R agentibe:agentibe "$release"
for service in "${services[@]}"; do
  cat > "/etc/systemd/system/$service.d/99-agentibe-release.conf" <<EOF
[Service]
WorkingDirectory=$release
ExecStart=
ExecStart=/usr/bin/node $release/scripts/shared-server.mjs
EOF
done
systemctl daemon-reload
for service in "${services[@]}"; do
  [ "$(systemctl show "$service" -p WorkingDirectory --value)" = "$release" ]
done
systemctl restart "${services[@]}"
healthy=0
for attempt in $(seq 1 60); do
  if ready=$(curl -fsS --max-time 3 http://127.0.0.1:4173/health/ready 2>/dev/null) &&
    printf '%s' "$ready" | node -e 'let b="";process.stdin.on("data",c=>b+=c).on("end",()=>{try{const j=JSON.parse(b);process.exit(j.status==="ready"&&j.storage==="postgres"&&j.schemaVersion===5?0:1);}catch{process.exit(1);}})'; then
    healthy=1; break
  fi
  sleep 1
done
for service in "${services[@]}"; do
  systemctl is-active --quiet "$service" || healthy=0
done
if [ "$healthy" != 1 ]; then
  systemctl stop "${services[@]}" || true
  echo "Release needs attention. Keep maintenance enabled; do not start pre-MFA code. Saved unit configuration: $state" >&2
  exit 1
fi
printf '\nRelease: %s\n%s\nSaved unit configuration: %s\n' "$commit" "$ready" "$state"
systemctl show --no-pager --full "${services[@]}" -p Id -p WorkingDirectory -p ExecStart
