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
