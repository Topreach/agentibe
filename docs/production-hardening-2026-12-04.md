# Agentibe production hardening register

Updated: 4 December 2026. Scope: the active VS Code repository. This is an implementation and evidence register, not a claim that all platforms are production-certified.

## Implemented in this revision

| Area | Behaviour | Verification |
| --- | --- | --- |
| Supplier quotations | Unique drafts; explicit send; immutable scope, subtotal, currency, expiry and commission snapshot; withdrawal before acceptance; buyer-owned acceptance; supplier-origin checkout; encrypted reusable referral; expired link rejection | Quotation lifecycle/security tests; HTTP access checks |
| Quotation attribution | Trusted enquiry retains offer/request/connection context; checkout referral freezes quotation subtotal; signed order reports must match it | Commerce regression; quotation referral tests |
| Company email | Authenticated request; encrypted durable outbox; random hashed single-use 30-minute token; explicit confirmation; bounded requests and delivery retries; no session created by the link | Email verification tests |
| Production publishing | A verified company inbox is required before publishing and when checking existing connections in production. An inbox check does not prove website control, business quality or fulfilment | Runtime identity gate; account verification tests |
| Device notifications | Buyer/seller consent controls; encrypted subscriptions; provider endpoint allowlist; generic lock-screen text; session-bound access; durable delivery queue; TTL; expired device cleanup and bounded retries | Simulated Web Push tests; real device delivery pending |
| Commission provider | Optional official Stripe SDK adapter; setup-only hosted card authorisation; immutable journal; isolated invoice items; automatic provider advancement disabled; exact payment evidence; no replacement charge for unknown outcomes | Simulated Stripe and common collection tests; real provider sandbox pending |
| Provider events | Raw-byte signature and timestamp validation; event replay handling; fresh provider reads; cumulative partial commission refunds; disputed/refunded statements pause referrals pending review | Signed event, duplicate and cumulative-refund tests |
| Operations | Private admin readiness report; public non-sensitive liveness endpoint; single-writer production lock; graceful shutdown; offline SQLite snapshots and file backups; checksum and database checks; restore only into empty directories | Operations and HTTP tests |
| Delivery checks | Full application regression CI matrix for Node 22/24 on Windows, Ubuntu and macOS; existing contract and portability workflows retained | Workflow added; remote matrix results still need observation |

Buyer checkout stays on the supplier website. Agentibe's B2B commission collection is separate. Live collection remains disabled unless a provider is configured and a private administrator explicitly enables it.

## Research decisions and sources

1. Use short-lived, single-use verification tokens; verifying an inbox does not authenticate a business. [OWASP email verification guidance](https://cheatsheetseries.owasp.org/cheatsheets/Email_Validation_and_Verification_Cheat_Sheet.html).
2. Require the buyer to approve the exact quotation version, and reject changed terms at acceptance. [OWASP transaction authorisation guidance](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html).
3. Use standards-based Web Push and explicit permission. iPhone/iPad users need the Home Screen web app and a user gesture to request permission. [MDN Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [Apple WebKit implementation requirements](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [maintained Node Web Push library](https://github.com/web-push-libs/web-push).
4. Use Checkout `mode=setup` for the supplier's saved business payment method. Verify the completed SetupIntent, its customer and off-session purpose on the server. [Stripe Checkout sessions](https://docs.stripe.com/api/checkout/sessions/create), [SetupIntent retrieval](https://docs.stripe.com/api/setup_intents/retrieve).
5. Keep provider invoices under explicit application control, exclude unrelated pending items, attach the commission item to its specific invoice, then finalise and pay only the exact frozen amount. [Stripe invoice creation](https://docs.stripe.com/api/invoices/create), [invoice items](https://docs.stripe.com/api/invoiceitems/create), [invoice payment](https://docs.stripe.com/api/invoices/pay).
6. A paid invoice alone is insufficient: reconcile its InvoicePayment, PaymentIntent and successful charge. [Stripe Invoice Payments](https://docs.stripe.com/api/invoice-payment/object). Confirm mode, customer, currency and amount.
7. Search is eventually consistent, so a missing search result never authorises creating a replacement invoice. [Stripe invoice search consistency warning](https://docs.stripe.com/api/invoices/search).
8. Preserve raw request bytes for signed webhook verification and reject stale signatures. [Stripe webhook guidance](https://docs.stripe.com/webhooks).
9. Convert ISK and UGX between ISO ledger units and Stripe's legacy two-decimal representation using checked integer arithmetic. Provider account currency eligibility and minimum charges remain provider constraints. [Stripe currency rules](https://docs.stripe.com/currencies).

Supplier activity email is also wired to the durable notification history. Suppliers explicitly opt in under Notifications & preferences and must verify their company inbox. Delivery honours suppression, account suspension, later opt-out and configured outgoing mail; the message directs them to private Agentibe records. No private buyer message is copied into these alerts. Disabled delivery does not accumulate historical alerts for later sending.

## Configuration and activation

### Email and account verification

Set `AGENTIBE_PUBLIC_ORIGIN=https://agentibe.com` in the existing service environment. In private admin Configuration, save SMTP, verify it, and explicitly enable outgoing mail. Verify a real inbox delivery; SMTP connectivity is not proof of delivery.

Suppliers use **Account & Settings → Company email verification → Send verification email**. They open the email and confirm once. Existing unverified suppliers cannot publish or stay discoverable in production until this check succeeds. Website authority and API approval remain separate requirements. Configure email before activating production suppliers.

### Device notifications

Generate one persistent VAPID key pair using the installed official library CLI:

```sh
npx web-push generate-vapid-keys --json
```

Store the private key only in the server environment, outside Git. Set:

```ini
AGENTIBE_PUSH_ENABLED=true
AGENTIBE_VAPID_SUBJECT=mailto:support@agentibe.com
AGENTIBE_VAPID_PUBLIC_KEY=<generated public key>
AGENTIBE_VAPID_PRIVATE_KEY=<generated private key>
```

Restart the service. Sellers enable device notifications in Account & Settings; buyers expand Device notifications in their request sidebar. Permission is requested only after clicking Enable. Alerts contain no private message, price or buyer identity. Delivery stops when the signed-in session expires or is revoked; the user can explicitly enable it again after signing in. Reuse the same VAPID keys across deployments. Rotating keys requires devices to unsubscribe and opt in again.

No daily marketing/check-in scheduler is implemented by this change. These are transactional activity alerts. Test browser-closed delivery, lock-screen presentation and click-through on actual target devices. OS delivery timing is not guaranteed.

### Optional supplier commission billing

Provider selection remains an operational choice. This revision supplies a Stripe adapter without making Stripe mandatory. Use it only with an eligible Agentibe business account. Start in test mode:

```ini
AGENTIBE_COMMISSION_PROVIDER=stripe
AGENTIBE_STRIPE_MODE=test
AGENTIBE_STRIPE_SECRET_KEY=<server-only test secret>
AGENTIBE_STRIPE_WEBHOOK_SECRET=<endpoint signing secret>
AGENTIBE_ALLOW_LIVE_COMMISSION=false
```

Create a provider webhook endpoint for `https://agentibe.com/api/billing/stripe/webhook`, subscribed to `invoice.paid`, `invoice.payment_failed`, `invoice.updated`, `invoice.voided`, `invoice.marked_uncollectible`, `charge.refunded`, and relevant `charge.dispute.*` events.

The private admin's Sales/Finance controls list `stripe_test` once loaded. Merely setting the key does not enable collection. An administrator must enable that provider, configure monthly billing terms, and the supplier must accept current commission/billing terms and explicitly authorise a payment method. The server verifies completion; a return URL is not payment evidence. A missing browser setup ID can be recovered from that supplier's pending setup record.

Run authorised provider sandbox tests for successful payment, decline, required authentication, duplicate events, partial/full refund, dispute, currency rules and network uncertainty. Failed Stripe payments require operator reconciliation; this adapter does not silently charge a new method or automatically replace an uncertain charge. Credit-balance invoices and unexpected allocations are held for review.

Live mode additionally requires `AGENTIBE_STRIPE_MODE=live`, a matching live key, `AGENTIBE_ALLOW_LIVE_COMMISSION=true`, the live endpoint signing secret and explicit admin enablement of `stripe_live`. These changes do not authorise live activation by themselves; preserve disabled live collection until the business approves and the sandbox acceptance evidence is recorded. Buyer payments and supplier payouts are outside this adapter.

## Deployment and recovery

This revision adds dependencies. Pulling files and restarting without `npm ci` will fail to load the new packages.

1. Review local server changes with `git status --short`; preserve any intentional changes before updating. Record the current commit for rollback.
2. Stop the service for a consistent backup/update: `sudo systemctl stop agentibe`.
3. From `/opt/agentibe`, run `git pull --ff-only origin main`.
4. Back up application data into a new restricted directory outside the application tree, on encrypted storage:

```sh
node scripts/data-backup.mjs backup /opt/agentibe/work /secure-backups/agentibe-2026-12-04 --stopped
node scripts/data-backup.mjs verify /secure-backups/agentibe-2026-12-04
```

The example backup location must exist on an appropriately secured volume. Backups include private account data and encryption keys; the tool sets restrictive file modes but does not encrypt the backup directory. Separately back up `/etc/agentibe/agentibe.env`, custom database locations, external vault-key paths and referenced credential files using your encrypted secret-backup procedure. The tool covers files under its selected source only.

5. Install pinned runtime dependencies: `npm ci --omit=dev --ignore-scripts`.
6. Keep `NODE_ENV=production` and the existing public origin in `/etc/agentibe/agentibe.env`. Add only the integrations being configured; do not replace this file with the development example. Run exactly one application writer, without PM2 cluster mode or multiple replicas.
7. Start and inspect:

```sh
sudo systemctl start agentibe
sudo systemctl status agentibe --no-pager -l
curl --fail http://127.0.0.1:4173/health/live
curl --fail https://agentibe.com/health/live
```

Use private admin **Configuration → Production readiness → Check readiness** to inspect configuration. Its report deliberately distinguishes configuration, disabled functions, pending validation and remaining engineering work.

To prove restoration, use a separate empty directory/instance:

```sh
node scripts/data-backup.mjs restore /secure-backups/agentibe-2026-12-04 /restore-test/agentibe-work
```

The tool refuses to overwrite an existing non-empty directory. Do not restore over a live database. For rollback, stop the service, deploy the recorded previous commit and its matching lockfile, reinstall dependencies and validate on a separate instance before restoring data. New schemas are additive, but a code rollback is not automatically proof of financial-state compatibility. Preserve provider journals and ledger evidence.

Role pages now omit the opposite role's optional scripts/styles. The service worker preloads only the small offline shell and caches static role assets as used, avoiding an eager download of both roles. This reduces unnecessary transfer and JavaScript parsing; it is not a measured end-user latency guarantee.

## Remaining development and validation

| Item | Current boundary | Next acceptance evidence |
| --- | --- | --- |
| Real supplier pilots | Fixture tests do not prove every store's API, media or checkout | One authorised ecommerce supplier and one service supplier, then more platform cohorts |
| Horizontal scale | Account JSON writes and SQLite remain single-writer | Transactional database migration, queue/workflow isolation, million-record routing and load/recovery tests |
| Native apps/desktop | PWA and browser packages exist; native binaries and signing are not completed | Platform builds, device testing, code signing and store approvals |
| Social integrations | Profile links and AI advice exist; authorised social review import does not | Specific provider APIs/permissions, evidence matching and app approval |
| Custom website data | Installers cannot infer arbitrary private schemas | Explicit catalogue source mapping, capability tests and truthful freshness declarations |
| Browser visual QA | HTTP routes and script syntax checked; browser automation host/input was unavailable | Manual desktop/mobile review of the new forms and controls |
| Provider finance | Adapter tests are simulated; live payment collection remains disabled | Eligible account, real sandbox events, settlement/reconciliation and approved activation |
| Recovery operations | Isolated backup/restore tests pass | An actual encrypted off-server backup and timed restoration drill |

## Revision and evidence log

- 2026-12-04: Added quotations, company-email verification, activity Web Push, optional Stripe commission adapter, signed event reconciliation, private readiness diagnostics, backup/restore tools, production process lock and full regression CI.
- Contract baseline refreshed after reviewing dashboard changes. Source hashes now canonicalise UTF-8 CRLF/LF line endings so Windows and Linux checkouts agree; content changes still fail the inventory check. Capability claims were not broadened.
- Local final test counts and commit are recorded in the completion message. Remote CI, live delivery, native releases and production deployment are not claimed as completed by local tests.

After each stage: run the affected security/lifecycle tests, then the full regression and contract checks when shared code changes. Record source links, exact commands, outcome, unresolved limitations and release commit here. Update the private readiness report if a capability changes. Keep credentials, private transcripts and supplier payloads out of this document and Git.

### Supplier-site confirmation follow-up

The subsequent implementation adds Admin → Sale confirmation, approved source verification and native Shopify Admin/WooCommerce paid-order readers, explicit commercial activation tied to the order-source revision, cross-website refund isolation, verified fulfilment and Buyer Bot purchases/reviews. See [supplier-site checkout and commission](supplier-site-checkout-and-commission.md) for researched source links, protocol and setup. Native platform reporting hooks and real sandbox validation remain merchant-specific requirements; read-only order access does not itself install attribution capture or native platform webhooks.


Superseding security implementation: [production web/admin security release](production-admin-security-2026-12-04.md). Administrator MFA, role-based permissions, one-use recovery and password/session lifecycle controls are now implemented. Earlier statements here that these admin controls still require development are historical. Configuration and real-environment acceptance remain pending.
