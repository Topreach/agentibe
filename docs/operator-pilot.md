# Local read-only supplier pilot approval

The operator CLI uses privileged access to the local application files. It is **not** an internet-facing admin login or a way for suppliers to approve themselves. Protect those files and run this only as an authorised operator.

Suppliers save a configuration, accept their current agreement, store dedicated credentials if needed and pass a current read-only search test. They can then request review from Websites & APIs. This records `pending_review` and disables an older publication for that website. A request is not approval.

From the VS Code project directory:

```powershell
node scripts/operator.mjs list --operator-id YOUR_OPERATOR_ID
node scripts/operator.mjs approve --operator-id YOUR_OPERATOR_ID --review REVIEW_ID --authority-ref EVIDENCE_REFERENCE --reason "Reviewed website authority, endpoint and returned data"
node scripts/operator.mjs activate --operator-id YOUR_OPERATOR_ID --review REVIEW_ID
node scripts/operator.mjs pause --operator-id YOUR_OPERATOR_ID --review REVIEW_ID --reason "Pilot paused for review"
```

Approval requires a current successful configuration/credential test, current supplier acceptance and website authority evidence recorded by the operator. It locks configuration, credential-version, profile and agreement fingerprints. The default pilot expires after thirty days; an explicit `--expires` timestamp must be within ninety days. Use `--media-permission approved` only when permission to display that supplier's media has actually been reviewed.

Only `pending_review` can become `approved`; only an unchanged, unexpired `approved` review can become `active`. Activation atomically publishes a **read-only pilot** connection. Pausing disables its publication and preserves its audit trail. A changed configuration, credential, profile or agreement blocks pilot access and requires a new review. Suspended/removed accounts and expired pilots cannot search.

Read-only pilot approval does not mark a supplier financially active, record payment-collection verification, waive commission terms or establish a general business-quality guarantee. Pilot results expose no Agentibe checkout/booking/referral handoff. Product availability is not a reservation. Existing source links remain available to view public supplier information. No native booking mutation, payment collection or payout is enabled.

Commercial activation retains the separate existing accepted-agreement, verified collection and account/connection approval gates. Live payment HTTP ingress remains disabled by user instruction.

Test fixtures are not real pilot suppliers. Real website authority and supplier permission must be supplied by the operator; the application does not invent that evidence.


## Supplier-site attribution and billing configuration

The following commands operate only on your locally configured account/connection records. Provisioning enables no buyer payment processing, automatic charge or supplier payout.

```powershell
node scripts/operator.mjs billing-propose --operator-id YOUR_OPERATOR_ID --account ACCOUNT_ID --terms-file PATH_TO_REVIEWED_TERMS_JSON
node scripts/operator.mjs reporting-provision --operator-id YOUR_OPERATOR_ID --account ACCOUNT_ID --connection CONNECTION_ID --secret-file PATH_TO_SERVER_ONLY_SECRET --evidence AUTHORITY_REFERENCE
node scripts/operator.mjs reporting-enable --operator-id YOUR_OPERATOR_ID --integration INTEGRATION_ID --enabled true
node scripts/operator.mjs reporting-events --operator-id YOUR_OPERATOR_ID --account ACCOUNT_ID
node scripts/operator.mjs reporting-confirm --operator-id YOUR_OPERATOR_ID --event EVENT_ID --evidence-file PATH_TO_ACTUAL_ORDER_EVIDENCE_JSON
```

Billing proposal JSON requires `id`, `evidenceRef`, `cycle` (`monthly` or `manual_statement`), explicit `netDays`, `reviewDays` and `creditLimits` entries containing currency and positive minor-unit amount. No cycle/due period/credit amount is supplied automatically. The supplier must accept current rate and billing terms separately. Existing legacy agreements are not silently migrated. New accounts use supplier-invoice policy requirements. Old verified deduction setup records remain historical until explicit migration.

Keep the dedicated signing secret in a protected server-side file, outside public folders and source archives. The CLI never prints it; the provision command returns a public integration ID with reporting disabled. Enable reports only after merchant ownership, endpoint and key exchange have been reviewed. This reporting permission does not itself approve search publication or checkout handoff.

Order evidence JSON has `{ "evidenceRef": "SOURCE_REFERENCE", "order": { ... } }`. The order must come from an authorised order/payment lookup or actual operator reconciliation; do not copy a browser candidate or blindly approve the merchant's submitted payload. Confirmation compares order/payment status, identifiers, currency, eligible amount and lines against the signed report. Paid/captured or refunded state must match the report type. Queue IDs and original rate snapshots are retained for duplicate handling.

Merchant callbacks are acknowledgement/confirmation inputs, not Agentibe processing buyer payments. A signed report initially waits for authoritative confirmation. Current default operation uses this operator reconciliation command; an actual automatic order-verifier integration remains supplier-specific and must be configured/tested. The helper can accept an injected trusted server verifier; none is enabled by default.

Download `/downloads/agentibe-merchant-attribution.zip` for Node server capture/signing helpers, optional non-financial browser hint and protocol documentation. This is a development integration package, not a deployed Shopify or WooCommerce app. The merchant needs to persist the token in real cart/order metadata and hook its paid/refunded backend events. Native platform plugin packaging and durable merchant-side outbox remain additional work.

The billing domain accepts verified invoice notices and applies currency caps/overdue checks, but it does not generate monthly tax invoices, schedule billing jobs, lock statements, handle full disputes/credits or collect money automatically. Those integrations/terms remain pending. Do not report a B2B invoice paid without reconciling its commission allocations separately.


## Pilot approval bridge completed — 15 November 2026

Verified the existing request → approval → activation → buyer-search flow and completed its supplier-facing status/notification connections.

- A review request now requires a current successful read-only test and accepted commission agreement before queuing; it disables the previous website publication.
- Requests, approvals, activations and pauses create supplier in-app alerts. Activation explicitly says read-only search and states that checkout referrals, bookings and payments remain disabled.
- A SQLite notification outbox is committed with the approval transition. Delivery failure preserves pending alerts for retry; dashboard reads and later transitions retry delivery. Stable notification IDs prevent duplicates and preserve the supplier's read/unread choice on retry.
- Failed publication rolls back the active review and its queued activation alert. Failed activation cannot send a false “active” message.
- Dashboard connection status distinguishes pending review, approved/awaiting activation, active read-only pilot, paused, expired and re-review required. Expiry and snapshot changes block buyer search without claiming that the connection remains active.
- Overview, website connections and notifications refresh every five seconds while visible. Refresh pauses while a supplier edits a form or has the website editor open. This is polling, not push delivery.
- No public operator approval endpoint was added. Approval remains restricted to the private operator service/CLI and authorised access to application files. A separately authenticated web admin interface remains outstanding.

Validation: 187 application tests passed. Additional isolated browser/backend testing exercised company signup, dashboard access, read-only health test, request, approval, activation, automatic status refresh, supplier activation notification, buyer search, blocked checkout handoff and removal from search after pause. Failure tests cover notification retries, duplicate/read-state preservation, publication rollback, changed snapshots and approval expiry.

No real supplier was activated. Real pilots still require an authorised supplier endpoint, credentials where needed, and genuine operator authority evidence. Live payments and commercial activation remain separate and disabled by this change. The next development stage is grounded Buyer Bot answers from authorised offer and policy evidence.


## Supplier API health alerts — 15 November 2026

Implemented automatic in-app alerts and dashboard health information when an approved supplier catalogue API fails and when it recovers.

Buyer search outcomes update durable connection health records, including timeout, authentication rejection, rate limiting, transport/server failure, blocked endpoints and incompatible/failed responses. Dashboard website cards show observed health, safe troubleshooting guidance, last check and last successful response. No raw exception payloads, credentials or request details enter notifications. Server upgrades are possible causes only; the system does not claim to know the actual cause.

A server-side scheduler checks eligible published connections even without buyer traffic. It wakes every minute, targets a five-minute minimum interval per connection, processes at most twelve records per pass with two concurrent read-only checks, and applies bounded deadlines and outage backoff. This is a bounded local-server monitor, not a global monitoring SLA or a million-supplier scheduler. The server must remain running; high-volume distributed scheduling remains future work.

Failing connections are temporarily excluded from buyer routing during their retry window. Background checks and successful manual tests of the unchanged, still-authorised publication can clear the outage. Recovery does not change API permissions, revive expired approvals, bypass configuration review or enable checkout/payments. An empty successful product search is not an outage.

Only outage and recovery transitions alert the supplier, avoiding repeated warnings on every failure. A durable outbox retries inbox delivery; stable notification IDs preserve read status if delivery is retried. Snapshot checks reject late observations from outdated or unpublished configurations. Existing supplier notifications also retain read-only test outcomes.

Validation: 190 regression tests passed. An isolated browser test simulated an API server failure and recovery, verified the warning panel and both notifications, and confirmed that pilot checkout remained blocked. No real supplier endpoint was changed or activated. Email and push delivery remain unconnected; these are in-app alerts.
