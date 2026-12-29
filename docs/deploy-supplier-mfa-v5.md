# Deploy supplier two-factor authentication to Ubuntu

This release requires schema compatibility version **5**, the matching web and worker code, and updated mobile/terminal clients for suppliers who enable 2FA. Keep the service in pre-launch/maintenance status until the deployment and live acceptance checks pass. The production-approval flag is not changed by this procedure.

Use the full reviewed GitHub commit in the command below. It stages an immutable release, installs only server dependencies, makes a fresh PostgreSQL/configuration/key-ring backup, then stops the old services before applying the transactional compatibility migration. Existing protected environment settings and keys are preserved.

**Do not use an older deployment snippet for this release.** A pre-MFA release is intentionally incompatible with version 5. After migration, repair or roll forward with an MFA-compatible release; do not delete migration receipts or automatically restore a live database to bypass the security gate. The backup is recovery evidence, not permission to overwrite later transactions.

```bash
sudo bash <<'BASH'
set -Eeuo pipefail
umask 022
commit=PASTE_FULL_REVIEWED_COMMIT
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
state=$(mktemp -d /var/backups/agentibe/mfa-deploy-config-XXXXXXXX)
chmod 700 "$state"
for service in "${services[@]}"; do
  override="/etc/systemd/system/$service.d/99-agentibe-release.conf"
  install -d -m 755 "$(dirname "$override")"
  [ ! -L "$override" ] || { echo "Unexpected override symlink: $override" >&2; exit 1; }
  if [ -e "$override" ]; then cp -p -- "$override" "$state/$service"; fi
done

systemctl stop "${services[@]}"
if ! /usr/bin/node --env-file=/etc/agentibe/shared.env scripts/shared-operations.mjs schema; then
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
if [ "$healthy" != 1 ] || ! systemctl is-active --quiet "${services[@]}"; then
  systemctl stop "${services[@]}" || true
  echo "Release needs attention. Keep maintenance enabled; do not start pre-MFA code. Saved unit configuration: $state" >&2
  exit 1
fi
printf '\nRelease: %s\n%s\nSaved unit configuration: %s\n' "$commit" "$ready" "$state"
systemctl show --no-pager --full "${services[@]}" -p Id -p WorkingDirectory -p ExecStart
BASH
```

The schema command migrates using the active database URL from the protected environment file; it does not switch databases or import a replacement snapshot. Backups are retained under the existing private backup root. If private-file checks, PostgreSQL access or migration validation fail, investigate the actual error instead of weakening the checks. Syntax validation of these commands is not an executed server deployment.

After readiness returns version 5, verify actual supplier web sign-in, company email delivery, app-code enrollment, backup-code recovery, logout/login, email resend and terminal/mobile sign-in using a dedicated test supplier. Never post its QR secret, password, email codes or recovery codes into logs or chat. Publish the updated installed-app builds before asking existing app users to enable the feature.
