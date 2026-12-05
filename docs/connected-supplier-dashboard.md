# Agentibe — Connected supplier dashboard

Updated: 10 November 2026

## Dashboard sections

| Section | Working application behavior | External dependency / remaining work |
|---|---|---|
| Overview | Account status, enquiry/order/site counts, optional unread count, next step | No invented trading activity |
| Enquiries & quotations | Reads account-scoped trusted enquiries; saves priced, expiring quotation drafts | Authenticated buyer request delivery and confirmed quotation sending are not connected |
| Orders & fulfilment | Reads verified attributed paid orders; supplier can record preparation, dispatch, service progress or reported completion and an optional tracking link | Carrier updates and independent completion confirmation remain separate |
| Sales & commission | Reads existing commission agreement, paid orders, commission accruals and refund adjustments; keeps currencies separate | Payment collection, reconciliation and settlement not connected; no commission rate assumed |
| Reviews | Displays purchase-linked reviews; saves supplier replies to published reviews for moderation | Reply moderation and public reply publication workflow still required |
| Support & admin queries | Creates persistent supplier support tickets; shows existing admin queries; supplier responses use existing account service | Admin support inbox, support staff responses and email routing not connected |
| Notifications | Persistent activity inbox and mark-as-read; records credential changes, tests, support and quotation activity | Email and push providers not connected |
| Websites & APIs | Existing company research/configuration, per-website credential storage/replacement/removal and read-only connection tests; honest non-live status | Activation still requires identity/domain checks, field/media review and operator acceptance |
| Settings | Company email/status, in-app unread preference, password change with current-password verification and session revocation | Email verification/recovery and controlled company-email changes remain pending |

## Account and data boundaries

The dashboard uses authenticated server-owned account identity; request JSON cannot select another supplier account. The existing SupplierAccounts service remains the source of paid sales, commission, reviews and admin cases. A dashboard-specific SQLite store contains enquiries, quotation drafts, supplier-reported delivery updates, review responses, support tickets, notifications and settings. Trusted enquiry ingestion is an internal integration method, not a public unauthenticated route. No fixtures are inserted into the running application's accounts. Profile edits synchronize to the supplier account and retain existing verification invalidation rules.

Supplier delivery reports do not mark a purchase independently fulfilled. Quotation drafts do not imply buyer delivery. Supplier responses do not change a buyer rating. Commission accruals do not imply money collection. No supplier can record their own verified paid sale through the dashboard.

## API credential and test scope

Local credential storage uses AES-256-GCM authenticated encryption with random per-write IVs and account/website binding. The local encryption key is separate from the database; both stay in private runtime files excluded from source backups and extension packages. APIs return only stored/revoked metadata, never the secret. Credential forms do not store secrets in browser local storage; password fields are cleared after submission. Replacement/removal and endpoint changes invalidate the current test status. Removing the local copy does not revoke the credential on the supplier's system.

This is a development vault, not a production-managed secret service. Production requires managed key protection/rotation, deployment access controls and HTTPS. Credential writes are accepted over HTTPS or local loopback development only.

Read-only testing uses the existing category-aware driver and DNS-pinned, bounded public HTTPS transport. The supplier must explicitly authorize a test. Credentials are restricted to the researched website's exact origin; other API origins require operator approval. Unknown backends/security-review holds cannot be tested. Test policy permits only a bounded diagnostic search; it neither changes supplier approval nor enables buyer search. Test results expose status and count without returning fetched inventory or authentication data.

Encryption reference: [Node.js crypto documentation](https://nodejs.org/download/release/v24.22.1/docs/api/crypto.html).

## Verification

119 automated application tests pass, including dashboard account separation, trusted enquiry ingestion, quotation status, delivery boundaries, purchase-linked replies, case responses, encrypted storage, credential changes, read-only testing, persistence and password/session changes. Chrome fixture verification covers all nine tabs, quotation creation, fulfilment updates, commission display, review reply, support and admin responses, credential storage/testing, saved preferences, reload and a 390px phone layout. No page errors or horizontal phone overflow. Browser fixture data was isolated from the real application stores; no external supplier was contacted and no new AI research charge was incurred.

## Reliability follow-up — 5 December 2026

Enquiry replies now append in one SQL update scoped to the owning supplier and, for buyer replies, the owning buyer. The update enforces the existing 100-message cap atomically, preventing simultaneous writers from overwriting messages or bypassing the cap through read/modify/write races. Notification hooks remain after persistence; this is not a transactional notification outbox.

Duplicate-offer and hourly buyer enquiry checks use SQL queries backed by expression indexes rather than loading every supplier enquiry. Creation still requires a transactional uniqueness/idempotency design before distributed deployment. The supplier dashboard still returns unpaginated collections; this change does not silently truncate existing records.

Validation: 564 application tests passed, including a new test using two worker threads with independent connections to one temporary database. All 80 submitted replies survived. Account isolation and message-cap checks passed. This is a regression test, not a throughput or million-user load benchmark.

Release work remains: paginated/filterable enquiry and message APIs and UI; retry-safe enquiry creation and sending; transactional outbox/durable notification recovery; shared database and distributed admission controls; per-supplier connection budgets and circuit breakers; multi-server failover and backup-restore drills; workload-based load tests measuring latency percentiles, errors, queue age, recovery and cost. Keep the current eight-search process guard until replacement capacity controls are implemented and verified. No production deployment was performed for this change.


## Reliability release follow-up — 5 December 2026

This supersedes the corresponding outstanding items in the earlier follow-up; it does not mark the entire platform production-ready.

- HTTP supplier dashboard enquiries now use 25-record cursor pages (maximum helper limit 50), scoped to the signed-in account and optional owned website. Older/newer controls preserve cursor history; website changes request a fresh page. Related quotations are queried for the displayed enquiries. Legacy internal `view` calls remain compatible; other dashboard collections are not yet fully paginated.
- Buyer conversations now have 25-record pages and older/newer controls. Quotations are joined to buyer-owned enquiries before projection, scoped to the visible conversation page, with a 100-quotation response cap. Very large quotation histories still need their own pager.
- New clients attach a request identifier to enquiry creation and replies. Retrying the same identifier returns the saved conversation; reuse with different content is rejected. Creation checks and writes are protected by one database transaction. Old clients without identifiers remain compatible but cannot gain duplicate-reply protection automatically. Identifiers persist for a form attempt, not across a browser reinstall or cleared local state.
- Record changes and notification-enqueue events commit together. Failed synchronous enqueue attempts remain in a durable local outbox for the server worker to retry; rollback removes both record and event. Enqueue is at least once and downstream event identifiers deduplicate retries. This is not a guarantee of device/email delivery: opt-in, provider configuration, provider queues, credentials and recipient/device validity still apply.
- Routing now keeps its bounded shortlist as the outer join, then looks up connection IDs. A one-million-record synthetic benchmark exposed the old enabled-first join scanning the registry. Regression tests assert ID-based connection lookups.

Validation: 577 application tests, 20 cross-language contract tests with no skips, 5 mobile tests and 4 packaged-screen checks passed. New tests cover account/website isolation, cursor stability under inserts, older quotation access, repeated/conflicting send identifiers, replay after offer expiry, independent writers, outbox restart/rollback, and 12-way fan-out with three stalled suppliers. Both Android 0.1.2/build 3 debug apps compiled; signatures, IDs and bundled assets verified. The phone was disconnected when installation was attempted, so 0.1.2 was not installed in this follow-up. iOS was not compiled. No production deployment occurred.

Remaining release gates include shared database/state migration, separate scalable message storage beyond the current capped JSON conversations, pagination of remaining large dashboard collections, distributed admission controls and notification workers, real platform/provider tests, multi-server failover and backup restore, end-to-end latency/load/cost measurements, and production rollout. Eight active searches per process remains an intentional guard; do not simply raise it to claim scale.
