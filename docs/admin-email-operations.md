# Admin email operations implementation

23 November 2026 · Supersedes the missing-email findings in the earlier admin audit

## Implemented

- Private **Email operations** page for inbound triage, outgoing records, body review,
  retry after reconciliation, pending cancellation and suppressed recipients.
- Durable SQLite queue with stable message IDs, content-based case-reply deduplication,
  stored attempts, backoff and restart recovery.
- Actual SMTP sending through the existing encrypted configuration, public DNS
  validation, pinned connection address, TLS validation and bounded DNS/socket/send
  timeouts. File/URL attachments are disabled. No credentials are returned to clients.
- Opt-in configuration for outgoing delivery and authenticated incoming relay events.
  SMTP must be verified before enabling outgoing delivery. Both channels default off.
- Saved in-app support replies automatically queue email when outgoing delivery is
  enabled. Buyer private-case email requires a verified account email. Supplier
  recipients come from the registered supplier account, not a client-supplied address.
- Queueing failure is audited and does not undo or lose the in-app reply. Admin
  feedback distinguishes in-app save from actual email queue status.
- Background processing: up to five due messages per 60-second tick, with a database
  sending lease. Normal server startup initializes the worker so an enabled queue
  resumes without requiring an admin visit. Test/embedded server factories do not
  initialize that worker unless explicitly requested.
- SMTP acceptance, provider-confirmed delivery, bounce and complaint are distinct
  statuses. Temporary explicit SMTP rejection gets bounded retries; unknown outcomes
  become **uncertain** and require operator reconciliation before retrying.
- Signed provider delivery/bounce/complaint events. Hard bounces and complaints
  suppress subsequent delivery; a late delivered event does not clear them.
- Signed incoming plain-text email intake with exact-body HMAC, five-minute timestamp
  validity, event deduplication/conflict checks, 64 KB event cap, message bounds and
  request-rate protection.
- Unverified/new senders enter triage. Existing buyer/supplier cases are linked only
  when the trusted relay reports sender authentication, the sender matches the case
  email, a random private reply token matches an accepted outgoing message, and the
  case is still open. Matching a registered email address alone grants no access.
- Replies to external triage senders can be queued by an authenticated admin after
  explicit confirmation. They do not grant private account or order access.

## Admin use

1. Open **Configuration → Email connection**. Save SMTP credentials and authorised
   sender details, then verify the current connection. Verification itself sends no
   message and does not prove inbox delivery.
2. Set the public website origin in Platform profile so email templates can include
   useful private-dashboard links.
3. In **Email delivery & incoming relay**, enter the receiving mailbox and a random
   webhook signing secret of at least 32 characters. The secret is encrypted; blank
   on a later save preserves it.
4. Configure a trusted email-provider relay for the contract below. A Reply-To value
   or mailbox address does not itself forward any mail. The provider must support
   the generated plus-address replies, or map them into the documented exact recipient.
5. After authorised provider tests, enable incoming and outgoing channels as needed.
   Enabling outgoing delivery authorises processing existing queued messages; review
   and cancel unwanted queued records first.
6. Monitor **Email operations**. “Accepted” means SMTP accepted a message, not that
   the recipient read or received it. Provider events establish the tracked outcome.

No real SMTP settings, mailbox, signing secret, delivery toggle or account data was
changed during implementation. No real message was sent.

## Relay contract

`POST /api/email/events`, `Content-Type: application/json`.

Headers:

```text
X-Agentibe-Timestamp: <Unix seconds or milliseconds>
X-Agentibe-Signature: <hex HMAC-SHA256>
```

Sign `timestamp + "." + exact raw UTF-8 JSON body` with the stored webhook secret.
The optional signature prefix `sha256=` is accepted. Keep the secret out of URLs.
The receiver accepts at most 120 events per remote address per minute.

Example new incoming message:

```json
{
  "eventId": "provider-unique-event-id",
  "type": "message.received",
  "from": "buyer@example.com",
  "to": "support@example.com",
  "subject": "Purchase complaint",
  "text": "Please review this purchase.",
  "senderAuthenticated": false,
  "spam": false
}
```

The relay must independently check the provider's authenticity and sender-authentication
evidence before setting `senderAuthenticated: true`. Do not copy an email body's claim
or the displayed From header into that trust flag. This is a trusted-relay contract,
not an automatic parser for every provider's native webhook format.

Reply messages preserve the exact generated recipient:
`support+<48-character-private-token>@example.com`.

Delivery events use the internal outgoing UUID carried in `X-Agentibe-Message-Id`:

```json
{
  "eventId": "provider-unique-outcome-event",
  "type": "message.delivered",
  "messageId": "<Agentibe outgoing UUID>"
}
```

Other outcome types: `message.bounced`, `message.complained`. The provider's SMTP
message ID is also retained for reconciliation. Event IDs must stay unique; identical
replay is harmless, conflicting content with the same ID is rejected.

## Private APIs

- `GET /api/admin/email`: latest 200 incoming/outgoing records and 100 suppressions.
- `POST /api/admin/email`: `queue_case_reply`, `reply_inbound`, `process`, `retry`,
  `cancel`. All require the existing private admin session and same-origin writes.
- `POST /api/admin/configuration`: `save_mail`, with revision checks, channel flags,
  receiving mailbox and optional replacement webhook secret.

Raw MIME/HTML extraction belongs to the trusted relay. This release accepts plain
text and rejects attachments; it does not download attachment URLs. Unknown, closed
or insufficiently authenticated replies remain triage records rather than entering
a private case. Incoming supplier messages have an event marker to prevent duplicate
case messages when a relay retries across the separate supplier-record database.

## Verification and release boundary

Full application suite: **418 passed, zero failed/skipped**. Focused email/admin tests
were rerun after worker startup wiring. Covered persistence, disabled delivery, SMTP
acceptance, retries, uncertain outcomes, cancellation, HMAC tampering/expiry, replay
conflicts, recipient checks, private case matching, unverified triage, suppression,
private HTTP controls, public signed HTTP intake and in-app reply failure isolation.
All SMTP/network provider behaviour in tests was simulated or local. No live provider
deliverability or browser visual certification is claimed.

Deployment still requires an externally reachable HTTPS receiver, actual SMTP sender
authorisation, a configured provider relay, domain authentication and an authorised
round-trip test. A localhost-only server cannot receive external provider callbacks
without a suitable hosted endpoint or development tunnel. Existing non-support email
templates remain reusable content; other event producers such as quotation delivery
and commission statement publication need their own implemented, tested triggers.

The current operations view is a bounded recent-record view, not a full mailbox
archive/search product. Suppression removal, attachments and provider-specific native
mailbox/IMAP connectors are outside this release. Live billing stays disabled.


## Supplier password recovery

Implemented 4 December 2026. Supplier login now links to `/supplier/forgot-password`; the previous `/supplier/password` address opens the same email-request flow. A recovery email opens `/supplier/reset-password` with a secret fragment token. The page removes the fragment from the address bar and asks for a new password and confirmation, without the old password. Dashboard password changes remain available separately.

Configure and verify SMTP in private Admin Configuration, then enable outgoing email. Set `AGENTIBE_PUBLIC_ORIGIN=https://agentibe.com` in the service environment, or set the trusted public website origin in admin configuration. Missing or disabled email configuration produces a clear unavailable response; the application does not claim to have sent an email.

The existing supplier authentication SQLite database holds reset-token hashes and an AES-256-GCM encrypted recovery-mail outbox. Encryption uses the existing admin settings vault key with recovery-specific authenticated data. Neither API responses nor admin email snapshots expose reset tokens. Keep the settings vault key and authentication database in protected backups.

Links expire after 30 minutes and are single use. Reset requires matching 15–128 character passwords, atomically updates the credential, revokes all supplier sessions and outstanding links, then queues a security notice. Password changes using the current password also invalidate existing links. Supplier onboarding, company records and website ownership are preserved. No automatic login follows recovery.

Requests return the same account-existence message and are rate limited by email and connection address. Mail delivery is asynchronous: an immediate batch is scheduled after the request, and the normal server worker checks again each minute. Pre-send failures have at most three attempts; unknown send outcomes are held without automatic resend. Expired encrypted messages are cleared and old records are cleaned up. Recovery mail has a separate protected outbox rather than appearing with its link in admin support-mail previews.

Automated tests use mocked email delivery and cover the full request/reset journey, expiry, replay, session invalidation, password matching, settings readiness, rate limits, encrypted storage, invalidation by a normal password change, same-origin checks and noindex recovery pages. Actual delivery through the production SMTP provider still needs an inbox test after server deployment.

Security reference: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html

### Guided SMTP setup and test

Saving SMTP through the shared admin screen automatically verifies public DNS, TLS and authentication. Saving the SMTP connection authorises outgoing delivery after a successful check, subject to the private server mail switch. No separate on/off control is shown. Failure preserves the saved settings but leaves outgoing delivery disabled. No email is sent by saving or verifying.

The test-recipient form explicitly queues a fixed test message through the durable email worker. Owner access and recent MFA are required; recipients are validated and tests are capped at three per minute. Email operations records queued, accepted, uncertain and provider-event outcomes. SMTP acceptance does not prove inbox delivery.

SMTP does not receive email. Incoming support messages require the separately configured signed provider relay and its private server switch; saving SMTP never invents mailbox credentials or enables unconfigured incoming access.

### Automatic transactional messages

Admin ? All settings ? Email templates includes editable verification, password-reset, password-changed and support-request messages. Preview uses sample values and never sends mail.

- Supplier registration requests company-email verification automatically when account mail is configured. If unavailable, the account remains created and verification can be requested from its dashboard.
- Verification and password-reset emails contain an expiring, single-use link. The runtime always includes the actual secure link even if an edited template omits it. Token links use URL fragments and are not included in public recovery responses.
- A successful buyer or supplier password change/reset queues a security confirmation for a verified account email, in the same database transaction. Incorrect passwords and invalid reset links produce no notice. Google-only sign-in does not generate a password-changed notice.
- Opening a buyer support/complaint or supplier support case queues one acknowledgement for the verified account email. Replaying the same request does not queue another message. The acknowledgement includes its case reference and private support link, without copying the submitted private message. Raw incoming relay messages do not trigger automatic replies to unknown senders.

Delivery requires the private server email switch, verified SMTP, the saved SMTP connection and the shared worker. Disabled email does not block support-case creation or password changes. Provider acceptance is recorded separately from confirmed delivery. Automatic messages respect recipient suppression and current verified account identity before sending; they are transactional, not marketing subscriptions.

The shared admin screen uses connection actions instead of delivery switches: save SMTP to connect outgoing mail, and save receiving-mailbox/signing-secret details to connect an available inbound relay. Incoming configuration preserves outgoing permission. Private server opt-outs remain enforced and are never bypassed by the interface.

### SMTP configuration review (9 December 2026)

The setup screen follows sender identity ? outgoing server/login ? save and verify ? delivery test. Required fields are sender email/name, public SMTP hostname, port/encryption, SMTP username and an initial password. A saved encrypted password can be retained by leaving its replacement blank. Provider-issued SMTP usernames need not be email addresses. Reply-to is optional and does not configure incoming access.

The connection action validates the complete settings before saving or contacting the provider. TLS uses implicit encryption on port 465 or required STARTTLS on port 587, certificate verification, public DNS pinning and bounded timeouts. Diagnostics distinguish authentication, DNS, hostname policy, TLS, connectivity and timeout errors without returning raw provider responses or credentials. Existing server email opt-outs remain enforced; a verified login can coexist with a hosting delivery restriction, which the screen reports explicitly.

The test form remains unavailable until the saved connection can send, and is locked when the SMTP form contains unsaved edits. Its private status endpoint reports queued, sending, accepted, delivered, bounced, failed, suppressed, cancelled and uncertain outcomes. A test is tied to the verified SMTP revision and cannot silently use changed credentials or a different sender. Definite provider rejections are reported as failures; an ambiguous interrupted submission is not blindly retried. Status refresh stops when the page is left. Provider acceptance is not inbox-delivery proof.

Research used primary documentation:

- [Nodemailer SMTP transport](https://nodemailer.com/smtp): authentication, TLS modes, verification and the limits of verification.
- [Nodemailer error reference](https://nodemailer.com/errors): connection, authentication, TLS and SMTP response classifications.
- [Google app-password guidance](https://support.google.com/accounts/answer/185833): eligible accounts, two-step verification and app-password constraints. Google recommends OAuth where available; this form currently supports SMTP username/password authentication, not a Gmail OAuth connection.
- [Amazon SES SMTP requirements](https://docs.aws.amazon.com/ses/latest/dg/send-email-smtp.html): authenticated SMTP and authorised sender identities. Provider policies and sending quotas still apply.
