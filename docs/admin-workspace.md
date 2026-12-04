# Agentibe private administration

Implemented 15 November 2026.

## Access

Open `http://127.0.0.1:4173/admin/login`. Create the first administrator from an interactive VS Code terminal in `C:\Users\DELL\Agentify-VSCode`:

```powershell
node scripts/admin-account.mjs your-admin-email@example.com
```

Choose and confirm a password in the hidden terminal prompt. No default admin exists, there is no public admin signup, and no admin password is embedded in source or displayed in the application. Existing buyer and supplier credentials do not grant admin access. Admin credentials are stored in a separate SQLite database using the existing scrypt password hashing and hashed, expiring sessions. Login is rate-limited; cookies are HttpOnly/SameSite=Strict and use Secure on HTTPS. Writes require same-origin JSON. Sign-out revokes the admin session.

This is the local administration foundation. Internet deployment still needs operational hardening such as HTTPS infrastructure, administrator MFA/recovery, backups and durable distributed services. Password recovery and administrator roles beyond the current full-operator role are not implemented.

## Working sections

1. Overview — supplier/buyer counts for the loaded account window, open support and complaint counts, operational shortcuts.
2. Suppliers — recent registration records, company/representative details, business type, offerings, terms acceptance, account status and connection health. Send a correction query, suspend or remove from participation.
3. Buyers — account identity, email verification state, registration date, search-record count and attributed-order count. Private chat transcripts are not automatically exposed.
4. Support inbox — existing supplier dashboard support requests and buyer questions, admin replies, follow-up messages and case closure. Supplier replies remain in the original dashboard record.
5. Buyer complaints — every submitted buyer complaint automatically enters the admin queue. Optional order linkage checks buyer ownership and supplier identity. Pre-purchase complaints are allowed and are not labelled verified purchases. Complaints do not automatically punish suppliers.
6. Supplier queries — admin correction requests, supplier responses and reasoned resolutions: no breach, warning, correction required, suspension or removal. Explicit confirmation is required before restriction. Only the admin's correction request is forwarded; private buyer text is not copied automatically.
7. API approvals — read-only pilot queue, safe endpoint/adapter and current test details, snapshot fingerprint, authority evidence input, approval, activation and pause. Existing commercial, agreement, test and permission gates remain in force.
8. Commission — currency-separated net accrued commission, reconciled receipts, outstanding balances, per-order commission and supplier invoice records. Record an independently checked external receipt with amount, transaction reference and evidence reference. Existing amount limits and duplicate checks apply. This does not charge, receive funds into Agentibe, withdraw money or mark a buyer order paid.
9. Reviews — publish/hide purchase-linked buyer reviews with a moderation reason. Supplier reply moderation/publication is not yet wired into this screen.
10. Audit trail — administrative actions and existing supplier-account decision records. Suspension/removal preserves orders, commission, complaints and audit history. Removal blocks participation rather than deleting evidence; reinstatement remains a separate operator review.

The old unauthenticated `/admin-preview` route is retired. `/admin` requires the separate admin session. The existing private operator CLI remains available, and authenticated web admin actions now call the same approval service.

## Buyer and supplier communication

Buyers open `/support/buyer` through “Support & report a supplier” in the Buyer Bot navigation. They must sign in to submit and view their own cases. They select support/complaint, supplier, optional owned order, subject and message. Admin replies are delivered in that private conversation. The admin queue checks for updates every fifteen seconds when the operator is not editing; buyer support checks for replies without overwriting unsent messages. Supplier support keeps its five-second dashboard refresh and preserves expanded conversations. Email, push and external support-provider delivery are not connected.

No complaint or support message was sent to a real buyer or supplier during development. Browser testing used isolated temporary accounts and databases.

## Current limits and validation

User directories show up to 200 recent accounts and support lists up to 200 cases per channel. The UI labels the account window; server-side pagination, full-text search and large-scale queue workers remain future work. This is not a complete million-account reporting system. Commission collection, withdrawals and buyer payment processing remain disabled pending the user's payment-provider choice. No administrator account was automatically created on the real application.

195 regression tests passed, including new role-isolation, same-origin protection, private complaint threads, owned-order checks, supplier support replies, confirmed restrictions and commission receipt reconciliation tests. An isolated Edge test verified admin login, buyer complaint submission, admin replies to both roles, supplier correction queries and confirmed suspension across all ten views at widths 1440, 768, 390 and 320 pixels. No browser errors or horizontal overflow were observed.


## Revision — 15 November 2026: admin configuration centre

## Platform profile

Store the platform name, support email, public website origin, default language tag and operational time zone. Branding and support email are used in email template previews; the public origin validates Google callback configuration. The default language/time zone are recorded operational defaults, not a replacement for the existing automatic regional language selection or each buyer/supplier preference. Existing dates continue to use the viewer’s browser until an explicit display policy is integrated.

## Google buyer sign-in

Manage enable/disable, Google OAuth client ID, exact authorised callback URL and client secret. Saving managed Google settings takes precedence over existing environment/.env.local configuration; no managed record preserves the original environment behaviour. Explicit disable remains disabled even when older environment values exist. The existing buyer authentication flow reads saved settings without requiring a restart. Suppliers continue to use company email/password and cannot use Google sign-in.

Create the web OAuth client in your Google account and register the exact callback `/api/auth/google/callback` shown by admin. Real provider acceptance is established when a buyer successfully completes OAuth; saving credentials alone is not proof of a working account connection. Do not put secrets into support messages or source code.

## SMTP email connection

Manage public SMTP hostname, TLS port 465 or STARTTLS port 587, username, password/app password, sender name/email and reply-to address. SMTP verification resolves and validates public DNS addresses, pins the connection target, requires TLS with certificate checks and authenticates through Nodemailer. It is bounded and rate-limited. Private/internal endpoints are blocked. Provider errors are reduced to safe guidance rather than echoing credentials or server payloads.

Verification sends no email and does not establish whether a sender address will be accepted or a message will reach the inbox. Saving any SMTP changes clears prior verification. The interface shows unconfigured, saved/unverified, verified or failed status with last-check time. Automatic email dispatch, event-to-email outbox, delivery/bounce handling and unsubscribe/notification policy are not connected by this change. Existing in-app notifications remain operational.

Reference: [Nodemailer SMTP verification documentation](https://nodemailer.com/smtp#verifying-the-configuration) describes `verify()` as a connection/TLS/authentication check without message delivery. [TLS transport options](https://nodemailer.com/smtp) document STARTTLS requirements and TLS server names for pinned IP targets.

## Email templates

Twelve editable plain-text templates: buyer support reply, supplier support reply, correction query, pilot approval, pilot activation, API failure, API recovery, new buyer enquiry, quotation, commission statement, buyer complaint acknowledgement and account security. Each has a subject, body, supported variables, revision, saved timestamp, sample preview and restore-default action. Unknown placeholders and subject line breaks are rejected. Previews render as text and never execute template HTML. Draft previews do not send messages. Templates remain a managed content library pending event-driven delivery integration.

## Registered suppliers and commission paid

The supplier directory now searches registered company names and company emails across the registration database, with server-side pagination rather than a fixed latest-200 list. It includes registration-only accounts that have not opened their supplier dashboard. Supplier details, support/correction queries, suspension/removal and connection health remain accessible. Overview supplier/buyer totals use database totals. The buyer list and support snapshot retain their previously documented bounded windows.

Commission tables now explicitly show per-order commission due, verified receipts paid and remaining amounts, alongside currency-separated totals, receipt evidence references and supplier invoice records. Money is not summed across currencies. Recording a reconciled receipt documents an independently checked external payment; it does not process a charge or withdraw funds. Live collection and withdrawals remain disabled pending the user's provider choice.

## Security, persistence and installation

Google/SMTP secrets are stored with AES-256-GCM, outside public files. Admin reads return only stored/not-stored indicators and empty credential inputs. Blank input preserves an existing credential; removal is explicit. Settings writes are administrator-only, use same-origin JSON, check revision conflicts and appear in the audit trail. Secret values do not enter audit records or portable archives. Back up the settings database and its protected encryption key together using your operational secret-handling process.

By default configuration is stored under `work/admin-settings.sqlite` with its separate `.key` file. Environment overrides are `AGENTIBE_SETTINGS_DB` and `AGENTIBE_SETTINGS_KEY_FILE`; isolated operations/test databases derive their own settings file. A changed or unavailable managed Google vault fails closed rather than silently switching to another credential source.

Nodemailer is installed and pinned in the root package/lock files. On a fresh portable source copy, run `npm ci` from the project root before `npm start`. No node_modules, database, encryption key or actual provider credential is added to the source download. Existing installations in this working project already have the dependency installed.

Validation: 200 regression tests passed. Tests cover credential encryption/redaction, stale saves, credential replacement/removal, runtime Google configuration, protected endpoints, DNS/private-host blocking, TLS requirements, safe SMTP failures, non-sending verification, template validation/preview/reset, supplier query validation and pagination. Isolated Edge checks passed at widths 1440, 1024, 768, 390 and 320 for all four configuration sections, saving and redaction, selected-template retention, supplier search and paid-commission columns. No real emails, Google OAuth requests or provider-verification attempts were made.


Current server access and review: [4 December 2026 admin access and configuration review](admin-server-access-and-review-2026-12-04.md). This supersedes older statements here about deferred provider adapters and available settings; production certification, MFA, granular roles and administrator recovery are still outstanding.
