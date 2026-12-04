# Production web/admin security release

4 December 2026. Scope: the existing single-server Agentibe website and private administration. Live provider accounts, credentials and service activation are intentionally left for configuration. No remote systemd, Nginx, database, provider account or real administrator credential was changed during implementation.

## Implemented controls

- Production admin MFA is mandatory when `NODE_ENV=production`, with no environment bypass flag. The password stage grants a short-lived verification cookie, not an account session. An unenrolled operator must scan a locally generated QR code or enter the setup key and prove the authenticator before receiving private access.
- Authenticator secrets and pending enrolment secrets are AES-256-GCM encrypted with user/challenge-bound authenticated data. Keep `admin-auth.sqlite.key` with its database in protected backups. An existing MFA database without its matching key fails closed; never generate a substitute key.
- TOTP is provided by maintained OTPAuth and QR generation by node-qrcode, with exact pinned dependencies. Codes are six digits, 30-second periods, bounded clock tolerance and a durable counter preventing reuse across challenges or sensitive actions. Verification challenges expire after five minutes and have five attempts; additional account/address limits survive restarts.
- Ten random 128-bit recovery codes are displayed once and stored only as hashes. Each works once alongside the password. Replacing an authenticator revokes old recovery codes and sessions; replacing recovery codes invalidates all old codes.
- Separate owner, operations, support, finance and auditor roles are enforced by server endpoint/action guards. Default-deny routes, restricted dashboard projections, owner-only operator changes and last-owner protection prevent navigation-only security. The first provisioned account is an owner; subsequent accounts default to operations unless an explicit role is chosen. Existing legacy admins retain their previous owner access during migration and should be reviewed.
- Current-password and fresh-factor checks protect authenticator replacement, recovery-code replacement, password change, session revocation and operator-role changes. Changed permissions immediately revoke the affected account’s sessions. Auditors cannot modify platform records; each operator can manage their own account security.
- Sessions have an eight-hour absolute lifetime and a 30-minute inactivity limit. Background dashboard polling does not renew activity; a throttled interaction endpoint records actual UI interaction. Password change/recovery revokes all sessions and pending challenges.
- Admin password recovery uses a generic response, bounded requests, a 30-minute random single-use token and a separately encrypted email outbox. Reset tokens are passed in the email link’s URL fragment and removed from browser history before submission. Password reset preserves MFA and rechecks expiry/version at commit after password hashing. Recovery delivery uses configured SMTP only; it never disables the authenticator.
- Private security event records contain action/time identifiers, not passwords, factors, setup secrets, reset tokens or recovery codes. Google login remains buyer-only, including an explicit rejection in the admin authentication class.

## Configuration remaining

1. Apply the production runtime and reviewed service account/environment permissions. Use Node 24, one application process and the existing HTTPS origin. `scripts/production-preflight.mjs` checks runtime, production mode, origin, dependencies, private storage and backup path coverage without contacting a provider.
2. Provision or use the private server administrator, complete authenticator enrolment and store recovery codes. Verify accurate system time/NTP. Use `node scripts/admin-account.mjs email@company.com --role=support` for additional private operators, as the same service user with the same protected environment/database settings.
3. Configure buyer Google credentials and the exact redirect URI in the existing Configuration centre. No Google account grants admin access.
4. Configure and verify SMTP, sender identity and explicit outgoing permission. Configure the signed incoming relay and perform actual reset, support, delivery and bounce tests. No SMTP credentials or live messages were used during this implementation.
5. Configure an eligible supplier-commission provider, validate its signed events, agreed supplier rates/mandates, sandbox paid/refund/failure cases and reconciliation. Buyer checkout remains on supplier websites. Live commission permission remains disabled unless explicitly configured and enabled.
6. Configure encrypted off-server backup storage and monitoring, then enable the optional backup service/timer. Test restoration on a separate instance. The bundled backup pauses the application for consistency and restarts it through an exit trap; it is a maintenance backup, not a zero-downtime mechanism.

## Deployment assets

`deploy/agentibe.service` runs under a dedicated account, with a read-only system, explicit writable data path, private temporary/device access, restrictive file mode, no added privileges and restart/graceful-stop bounds. `deploy/nginx-agentibe.conf` is a domain-specific reference for the existing Cloudflare origin certificate and local port 4173, not a replacement for other sites. Review current server files before using either template.

`deploy/agentibe-backup.service`, its timer and `scripts/production-backup.sh` provide opt-in scheduling. The timer is 03:00 Bahrain time plus up to 15 minutes of random delay. Backups contain private data and keys; the destination must be protected encrypted storage. Custom data/key locations must match the service sandbox and backup coverage, rather than being silently omitted.

Update preparation: verified backup first; `git pull --ff-only origin main`; `npm ci --omit=dev --ignore-scripts`; run the preflight with the service environment; restart; check `/health/live`, HTTPS routes and admin MFA. Do not overwrite an existing environment file with the example. Do not delete `work` or replace encryption keys.

Database tables are additive and legacy accounts are migrated without deleting records. **Do not roll back to a pre-MFA application while exposing its old admin routes:** the older code cannot enforce the new factor/role policy. Prefer a security-compatible roll-forward; if emergency rollback is unavoidable, block admin access at the proxy until a compatible build is restored. Retain the complete matching database/key backup.

## Acceptance scope

Tests verify local code and simulated provider interactions. The Linux service sandbox, actual Nginx configuration, real email inboxes, real buyer Google sign-in, real supplier checkout/provider events, clock synchronisation, off-server restoration and rendered desktop/mobile experience still need acceptance in the configured target environment. This document does not certify those unrun checks.

Multi-server/million-supplier operation requires a transactional storage migration and load validation. Native app/store releases and authorised social-platform integrations remain separate development/release scopes; this single-server web/admin security release does not claim to complete them. Library-only optional email templates remain labelled as such until their corresponding event workflows are connected.

## Primary references

- [OWASP authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [MFA](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html), and [password recovery](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html): reauthentication, recovery lifecycle and single-use expiry.
- [OTPAuth](https://github.com/hectorm/otpauth) and [TOTP API](https://hectorm.github.io/otpauth/classes/TOTP.html): standard TOTP generation and bounded validation; replay state is enforced in Agentibe.
- [node-qrcode](https://github.com/soldair/node-qrcode): local QR image generation without third-party secret transmission.
- [systemd execution sandbox](https://www.freedesktop.org/software/systemd/man/latest/systemd.exec): `ProtectSystem`, explicit writable paths and privilege restrictions.
- [Node SQLite](https://nodejs.org/api/sqlite.html): database snapshots and supported backup API. Node 24 is the reference deployment runtime.

## Restore safety and recent authentication

Protected settings, supplier restrictions, manual commission receipts, pilot activation and payment/connection controls require authentication within the last five minutes. The UI requests a password and fresh factor when that proof is stale, then retries the authorised operation. A cancelled or failed check makes no protected change. Concurrent prompts share one verification dialog.

Restoration into a separate empty directory now revokes restored browser/CLI/device sessions, pairing requests, password-reset/verification tokens and admin recovery codes. Administrator identities, roles and encrypted authenticator factors are preserved; counters are advanced so a recently used OTP cannot be replayed after restore. Wait for a fresh code (up to about a minute), sign in and generate new recovery codes. Lost factors/codes require controlled server-owner provisioning, never a database deletion or an email-only MFA bypass.

Restored email intake/delivery, automatic commission collection, merchant reporting and buyer-search publication are held disabled. Unsettled bills enter reconciliation review. Reconcile post-backup orders, provider payments/refunds and current supplier authority before explicitly restoring those permissions. Preserve restored credentials for verification but rotate affected passwords/keys if the incident involved compromise. The original backup remains unchanged and checksum-verifiable.

## Final validation evidence

Local application/regression suite: 549 passed. Connector conformance: 20 passed. Connector source inventory: 22 approved files matched. Production dependency audit: zero known vulnerabilities. Isolated DOM checks passed for seven configuration sections, authentication/enrolment/recovery flows, role-filtered navigation and shared recent-authentication prompts. Bash syntax check passed for the backup script. Local homepage, admin sign-in, recovery and authentication assets returned HTTP 200; private configuration/operator APIs returned HTTP 401 without admin credentials. Browser rendering could not be inspected because the browser host remained unavailable. No live Google, SMTP, payment, supplier or remote deployment test is claimed.
