# Agentibe deployment references

For a release that may need schema version 5, use `update-reviewed-shared.sh FULL_COMMIT` as root. It follows the reviewed [supplier MFA deployment procedure](../docs/deploy-supplier-mfa-v5.md): fresh PostgreSQL/configuration/key-ring backup, stopped-service transactional migration, matching web/worker release, and readiness plus individual service checks. Its migration process reads only the protected environment file, without inheriting unrelated shell environment settings. After a successful migration, failures require an MFA-compatible roll-forward rather than an automatic pre-MFA rollback. Bash syntax was checked locally and the non-root guard was inspected; executing that guard test was rejected by automatic approval review because the script could perform deployment actions. The deployment itself has not been executed locally.

`update-from-github.sh` updates the existing PostgreSQL web/worker installation when explicitly run as root with a full commit ID. It checks that the commit belongs to GitHub main, builds a separate release, snapshots the previous release overrides, restarts both units and checks readiness and video byte-range delivery. Failed activation checks restore the previous overrides. It preserves the protected environment and key ring and does not run schema migrations. Its snapshot contains service configuration, not a database backup. Keep using the shared backup operations guide for PostgreSQL protection. Bash syntax is checked locally; systemd and readiness checks execute on the Ubuntu host.

These files are reviewed templates, not automatically installed server settings. Preserve existing Nginx sites, private databases, encryption keys and the production environment file.

For the active PostgreSQL web/worker deployment, use the [shared backup operations guide](../docs/shared-backup-operations.md) and `agentibe-shared-backup.service` / `.timer`. The legacy backup templates below do not back up PostgreSQL. New templates must be installed and verified on Ubuntu before they take effect.

See [production web/admin security release](../docs/production-admin-security-2026-12-04.md) for configuration, acceptance and security-compatible rollback requirements.

The application reference uses `/opt/agentibe`, a dedicated `agentibe` account, `/etc/agentibe/agentibe.env`, private writable `/opt/agentibe/work` and loopback port 4173. Provision the private work directory as mode 0700 and key files as mode 0600; ownership must match the service account. Load the same environment for the terminal provisioning command and service.

Before enabling a changed unit on Ubuntu, run `systemd-analyze verify` on that unit and run the Node preflight as the service user with its environment. Before reloading Nginx, run `nginx -t`. These Linux checks have not been run from the Windows development workspace.

Keep Cloudflare SSL in Full (strict), use the installed matching origin certificate, and retain domain-specific server names. Configure trusted client-IP handling and edge rate controls before relying on per-address rate limits; never trust a browser-supplied forwarding header directly. The app also enforces durable per-account limits.

Backup scheduling is optional and requires `AGENTIBE_BACKUP_ROOT` on protected encrypted storage outside application data. Do not enable the timer before proving backup/restore and agreeing its brief maintenance interruption. No automatic deletion or retention pruning is included.
