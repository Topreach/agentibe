#!/usr/bin/env bash
set -euo pipefail
umask 077
app_dir="/opt/agentibe"
backup_root="${AGENTIBE_BACKUP_ROOT:?Configure AGENTIBE_BACKUP_ROOT on protected encrypted backup storage}"
data_dir="$app_dir/work"
case "$backup_root" in /*) ;; *) echo "Backup root must be absolute" >&2; exit 1;; esac
case "$data_dir" in /*) ;; *) echo "Data directory must be absolute" >&2; exit 1;; esac
mkdir -p -- "$backup_root"
resolved_backup="$(realpath -- "$backup_root")"
resolved_data="$(realpath -- "$data_dir")"
case "$resolved_backup/" in "$resolved_data/"*) echo "Backup storage must be outside application data" >&2; exit 1;; esac
backup_dir="$resolved_backup/agentibe-$(date -u +%Y%m%dT%H%M%SZ)-$$"
mkdir -m 700 -- "$backup_dir"
/usr/bin/node "$app_dir/scripts/production-preflight.mjs"
restart_needed=0
restart_application(){ if [ "$restart_needed" = 1 ]; then systemctl start agentibe; fi; }
trap restart_application EXIT
if systemctl is-active --quiet agentibe; then restart_needed=1; systemctl stop agentibe; fi
/usr/bin/node "$app_dir/scripts/data-backup.mjs" backup "$resolved_data" "$backup_dir/data" --stopped
/usr/bin/node "$app_dir/scripts/data-backup.mjs" verify "$backup_dir/data"
if [ -d /etc/agentibe ]; then tar -czf "$backup_dir/service-configuration.tar.gz" -C /etc agentibe; fi
systemctl cat agentibe > "$backup_dir/agentibe-service.txt"
git -C "$app_dir" rev-parse HEAD > "$backup_dir/release.txt"
echo "Backup verified. Retain it on protected encrypted off-server storage; test restoration separately."
