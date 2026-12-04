# Agentibe â€” Connected supplier dashboard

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
