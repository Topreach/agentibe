# Initial supplier staging migration

8 December 2026. This is an operational record converter for the small initial supplier dataset. It does not switch the production runtime or remove its remaining feature gates.

## Reported server state

The user verified PostgreSQL 16 on localhost:5432, schema version 3 writable, and the Agentibe/Nginx services active. The original SQLite/JSON service remains authoritative. The reported backup is `/var/backups/agentibe/pre-postgres-20261207T212005Z-2157273/data`, with 13 checksum/database-verified files. It contains one registered supplier, one account profile, one draft and one website reservation, no buyers/orders/commission balances, no stored supplier API credentials and no device subscriptions. The authentication importer has imported that supplier into PostgreSQL; no sessions or reset tokens were migrated.

## Converter

`npm run shared:import:suppliers -- --backup DIRECTORY` performs the source and target checks without creating supplier profiles or drafts. Add `--apply` to write the working PostgreSQL account, draft, website ownership and account audit tables in one transaction.

The converter verifies the complete backup, source ownership relationships, existing supplier authentication identity/password record, registration website, account URLs and draft website identities. Populated unsupported source tables (including credentials, orders, finance, live connections, admin accounts/configuration and dashboard records) stop this narrow conversion. System cursors/settings markers remain in the verified backup; they are not presented as converted configuration.

All supplier profiles/drafts/claims/audits are committed together. Conflicting target accounts, drafts, reservations or audit entries are refused; existing edits are not overwritten. Unchanged reruns are idempotent. Registered website reservations become owned and non-expiring, preventing a second account from claiming the supplier's domain. Existing website research/setup data is preserved. No API credentials are copied and no supplier connection is activated.

Receipts explicitly retain `runtimeCutover:false` and `requiresFreshBackupBeforeCutover:true`. The frozen backup does not include later changes while the original application continues running. A fresh backup and reconciliation are required before any eventual production switch.

## Runtime gates still open

The default `scripts/dev-server.mjs` launcher continues to use SQLite/JSON. Shared services have a guarded route boundary and are not a drop-in production replacement. Buyer chat/brief and grounded Q&A are now routed through the shared assistant (see `postgresql-buyer-assistant.md`). Native-device notification delivery, pairing/connection integrations, merchant attribution/commission collection and parts of private admin operations require further shared-runtime integration or release validation. Do not change systemd `ExecStart` or point the live website at an incomplete shared composition merely because the schema/import succeeds.

## Verification

Real isolated PostgreSQL tests verify dry run versus apply, owned operational account/draft reads, preserved research, non-expiring domain reservation, duplicate registration rejection, idempotent replay, all-or-nothing rollback when a later supplier conflicts, refusal of stored credentials/transaction data and backup tampering. Provider accounts, real emails, production credentials and the user's backup are not used by the tests.
