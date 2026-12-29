# Shared PostgreSQL backup operations

The shared runtime uses PostgreSQL. The older `production-backup.sh` and `agentibe-backup.timer` target the legacy SQLite runtime and do not protect the shared database.

## Verified host evidence supplied on 28 December 2026

The Ubuntu web and worker services both ran the same pinned `14a969a...` release under `/opt/agentibe-releases`. The web process environment identified `agentibe_cutover` as the active database. Readiness reported PostgreSQL schema 4. No matching scheduled application backup was discovered in the checked systemd/cron locations.

A fresh private backup was created at `/var/backups/agentibe/manual-20261228T190957Z-ldi1br`. Checksums passed, its dump restored without reported errors into a separate database, and the restored schema version and checked record counts matched the observed source counts: schema 4, two users, zero supplier connections/orders/commission entries. Saved environment and key-ring files from the earlier December 17 backup matched the current files; directories were mode 0700 and secrets mode 0600. These are user-supplied terminal observations, not a fresh automated inspection.

## New backup automation

`scripts/shared-backup.mjs` is designed to run as root on the Ubuntu PostgreSQL host. It:

- Reads the running web/worker process configuration without printing credentials, and requires matching database/key-ring settings.
- Accepts only a local PostgreSQL database and uses the local PostgreSQL administrator socket through `runuser`.
- Creates a private new backup directory, dumps the database in custom format, lists the archive, and copies the private environment, key ring and referenced `AGENTIBE_*_FILE` provider files.
- Records release-service paths and streaming SHA-256 hashes in a manifest. It rejects group/world-readable secret files and unsafe backup-root ownership/permissions.
- Leaves unsuccessful backup directories without a valid completion state for diagnosis. A usable completed set requires `COMPLETE` and absence of `INCOMPLETE`.
- Does not stop either application service, restore data, delete old backups, send messages or copy data off the host.

This script's local selection/refusal checks pass on Windows. Actual Ubuntu execution, systemd verification, file recovery and an isolated restore from an automatically generated set remain acceptance requirements. A hash or successful archive listing alone does not prove recovery.

## Installation after the reviewed revision is available on Ubuntu

Use the checked-out directory containing this new script as `SOURCE_DIR`; do not assume that the older running release already contains it. First verify the source revision and review changes.

```bash
SOURCE_DIR=/absolute/path/to/reviewed-release
sudo install -d -m 755 -o root -g root /opt/agentibe-operations/scripts
sudo install -m 644 -o root -g root "$SOURCE_DIR/scripts/shared-backup.mjs" /opt/agentibe-operations/scripts/shared-backup.mjs
sudo install -m 644 -o root -g root "$SOURCE_DIR/deploy/agentibe-shared-backup.service" /etc/systemd/system/agentibe-shared-backup.service
sudo install -m 644 -o root -g root "$SOURCE_DIR/deploy/agentibe-shared-backup.timer" /etc/systemd/system/agentibe-shared-backup.timer
sudo systemd-analyze verify /etc/systemd/system/agentibe-shared-backup.service /etc/systemd/system/agentibe-shared-backup.timer
sudo systemctl daemon-reload
sudo systemctl start agentibe-shared-backup.service
sudo journalctl -u agentibe-shared-backup.service -n 30 --no-pager
```

The operations copy is root-owned and independent of future web/worker release paths. The default root is `/var/backups/agentibe`, matching the observed host. A reviewed systemd override can set `AGENTIBE_BACKUP_ROOT` to a different protected root-owned directory. The default environment-copy source is `/etc/agentibe/shared.env`. Do not use this template unchanged for a remote database or a different environment layout.

After the first run, require successful service status, a complete manifest, correct file permissions, isolated restoration and a verified external copy before enabling the daily schedule:

```bash
sudo systemctl enable --now agentibe-shared-backup.timer
sudo systemctl list-timers --all --no-pager | grep agentibe-shared-backup
```

The timer is daily at 00:00 UTC (03:00 Bahrain), with up to 15 minutes of random delay. This permits up to approximately a day of database loss between backups. If that exceeds the agreed recovery-point objective, use a shorter interval or an established PostgreSQL continuous-backup service. No automatic retention deletion is provided: monitor available disk space and define retention before growth becomes significant.

## Recovery drill

Restore a selected `database.dump` into a newly created, isolated test database using `pg_restore --exit-on-error --no-owner --no-privileges`. Never target either live database. Verify schema, constraints and representative account, catalogue, financial, evidence and queue records. The empty commercial tables in the current backup do not prove restoration of populated ledgers.

For a full application drill, use a separate host or isolated service ports and configuration. Preserve the matching key ring, provision required database roles/grants, and verify that encrypted data decrypts. Keep mail, push, outbound supplier webhooks, live provider calls and financial collection disabled; do not attach production workers to the restored database. Review pending jobs before allowing any effects. Record elapsed restore time and agreed recovery objectives. Clean up only the specifically identified temporary databases after verification and ownership review.

## Off-server copy and alerting

Local copies protect against some application errors, but not loss of the Ubuntu server. GitHub source control and VS Code are not database-backup destinations. Never commit environment files, key rings or dumps to GitHub.

The immediate alternative is to encrypt a completed backup set with an established archive/encryption tool and transfer it to the owner's Windows machine over SSH/SFTP; confirm decryption and checksums there, and keep the decryption key/password separately. A fully automated launch needs separate encrypted backup storage, access credentials held outside Git, an independent stale-backup/failure alert and a named operator. No external destination, encryption key, schedule installation or successful alert delivery is claimed by this repository change.
