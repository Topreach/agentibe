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


## Shared-state staging follow-up — 5 December 2026

**Status: component implementation and local verification; application runtime cutover is not complete.** The active web application still reads its SQLite databases and account JSON ledger. Do not run multiple application writers or treat these results as million-request certification.

Implemented in this stage:

- Pooled PostgreSQL shared records with tenant predicates, optimistic revisions, bounded pages and payloads, verified TLS for remote databases, and transactions on one checked-out client.
- A durable PostgreSQL job queue with idempotent request keys, competing claims using `FOR UPDATE SKIP LOCKED`, expiring leases, heartbeats, stale-worker fencing, bounded concurrency, retries and dead-letter state. External side effects still require their own idempotency and cancellation semantics.
- A checksum-verified offline snapshot importer. It batches legacy SQLite/account records into `legacy.*` archive domains, refuses conflicting overwrites, skips filesystem key material and reports `runtimeCutover:false`. These archived rows are not a replacement for the active application's domain repositories.
- Explicit schema/import/probe commands. The shipped worker command handles **system probes only**; existing business email, push, health, AI and commission handlers have not been cut over to it.
- Bounded HTTP response pages and controls for the remaining supplier collections: orders, reviews, ledger, commission collections, invoices, support/admin queries, notifications and growth histories. Global financial summaries use integer arithmetic separately from visible pages. Deleted page anchors reset safely. Existing legacy readers still materialize collections before this response window; database-side paging and aggregates depend on runtime migration.
- Streaming backup hashes to avoid loading a whole large database into memory for checksum verification.

Verification evidence:

| Check | Observed result | Scope limit |
| --- | --- | --- |
| Application regression | 585 passed | Functional tests; not a capacity certificate |
| Real PostgreSQL integration | 8 passed, none skipped | Independent connections, revision conflicts, tenant predicates, rollback, worker-process death/replacement, leases, replay and fixture snapshot import |
| Cross-language supplier contract | 20 passed, none skipped | Includes PHP and WordPress; not every real deployment |
| Mobile checks | 5 tests and 4 packaged-screen checks passed | Android 0.1.3/build 4 compiled and signature/asset checks passed; iOS not compiled |
| Local public HTTP | 10,000 requests, concurrency 32, zero HTTP errors; p95 30.47 ms, about 1,950 requests/second | Homepage/role HTML/runtime only; no authenticated writes, AI, supplier APIs or payments |
| Shared component load | 5,000 writes at concurrency 32; p95 28.60 ms. Four worker processes completed 1,000 jobs with 1,000 unique test effects | Synthetic PostgreSQL components, not existing business workflows |
| Controlled PostgreSQL failover | Standby caught up; old primary stopped before promotion; committed marker and leased job recovered; stale token rejected; repeated job deduplicated | Fixed local endpoint and manual coordination; no production HA coordinator or full application failover. Latest measured recovery section: 656 ms |
| Live Shopify sandbox | Authorized read-only API returned 14 priced variants and 26 image references; sampled WebP image validated at 1600×1600. Search samples 828/575 ms | No activation, reservation, enquiry, checkout, email or payment. Zero videos returned, so playback is unverified. Public display still requires supplier media permission; buyer Q&A was not exercised |

Operations entry points (private staging configuration only):

```text
npm run shared:schema
npm run shared:import -- --backup VERIFIED_OFFLINE_BACKUP_DIRECTORY
npm run shared:probe
npm run shared:worker
npm run test:shared
npm run test:load:http -- 10000 32
npm run test:load:shared
npm run test:failover:shared
npm run test:supplier:live -- --hostname=OWNED_HOSTNAME --query=KNOWN_ITEM
```

The shared commands use `AGENTIBE_SHARED_DATABASE_URL`; integration tests use an isolated `AGENTIBE_TEST_PG_URL`. Remote PostgreSQL requires certificate verification (optional `AGENTIBE_SHARED_CA_FILE`). The component load script additionally requires `AGENTIBE_SHARED_LOAD_TEST=1` and a loopback target. Live supplier validation requires `AGENTIBE_LIVE_READ_ONLY=1`, reuses the matching encrypted credential and never prints it. Do not put credentials in Git or command-line arguments. The failover lab creates and stops only its own loopback clusters; its shell script checks the test directory and owner before control operations.

The next migration gate is still development: async repositories/handlers for authentication, onboarding, approved supplier routing, commerce/commission state and application messaging; production business-worker integration; typed data transformation and reconciliation; two application nodes against the same authoritative state; then authenticated buyer/supplier flows under load and injected failures. Preserve key continuity, sessions/revocation, supplier ownership, referral/rate snapshots and refund idempotency. Test managed-primary promotion/fencing and define workload, RPO/RTO and latency targets before production rollout. A probe worker and archive import must not be presented as that cutover.

The transaction and queue design follows the primary references for [pooled transactions](https://node-postgres.com/features/transactions) and [PostgreSQL row locking](https://www.postgresql.org/docs/current/explicit-locking.html). PostgreSQL's [failover guidance](https://www.postgresql.org/docs/18/warm-standby-failover.html) explains why a production HA coordinator and promotion/fencing procedures are separate from a local promotion test.

### Shared notification worker — 5 December 2026

`SharedNotifications` now provides shared-database scheduling, tenant-scoped
cursor pages and mark-read operations. `npm run shared:notifications` consumes
the `supplier_notification` queue. It does not send emails or push messages.
The supplier dashboard's existing event producers/readers are not switched to
this repository yet; starting this worker alone does not migrate the application.

Notification creation and job completion commit in one PostgreSQL transaction.
The transaction verifies the current lease before invoking the write and again
before completion; expiry rolls back both writes. Replacement workers cannot
publish using the old token. Handlers use `context.commit` for database effects;
external provider calls must not run inside that transaction and still require
provider idempotency. Queue cleanup is bounded and only touches the queues
handled by that worker, using `SKIP LOCKED` for expired jobs.

Verified locally: all 11 PostgreSQL integration tests passed, including delivery
deduplication, notification ownership, mark-read isolation, expired-lease rollback,
queue isolation, process replacement and snapshot import. This is a component
verification, not an authenticated whole-application failover result.

Remaining before multi-server cutover: asynchronous account/session repositories,
supplier registry and onboarding repositories, transactional enquiry/order/ledger
repositories, application producer/read-path integration, offline verified data
conversion, and authenticated multi-process load/failover acceptance. Ubuntu has
not been changed.

### Typed shared accounts and enquiries — 5 December 2026

Implemented `SharedAuth` with typed PostgreSQL users, sessions, registration,
guest-search allowance, history, authentication throttles and password-reset
records. Buyer HTTP handlers now await account operations, allowing the existing
handlers to use either SQLite or an injected asynchronous shared repository.
Two real local application HTTP servers were tested against independent pools:
sign-up on one, session/history on the other, logout and immediate revocation.

Password verification uses the existing scrypt parameters. Successful login
locks and rechecks the current credential before issuing a session, preventing
an in-flight verification of an old password from issuing a new session after a
password change. Changes and single-use resets revoke sessions transactionally.
Google account linking remains buyer-only and revokes the password sessions of
an unverified account when Google establishes authoritative ownership. Shared
IP/account counters replace process-local throttles in the new repository.
Reset-token generation is an internal mail-service operation: the token must
never be returned by a public recovery endpoint. Only its digest is persisted.
Existing supplier recovery email delivery is not switched to this repository.

`npm run shared:import:auth -- --backup <verified-offline-backup>` converts the
allowlisted legacy account files into typed shared tables. Password digests,
company registration, supplier email verification, buyer history and guest
allowance are preserved. Legacy sessions and reset links are not imported;
users must sign in again after an eventual cutover. The importer streams records
in bounded transaction batches, allows identical replay and rejects conflicting
existing records. Earlier completed batches remain staged if a later batch
fails; a completed receipt is only recorded after the complete conversion.
Neither this command nor schema preparation switches the application runtime.

`SharedEnquiries` adds indexed supplier/website and buyer cursor pages,
transactional request receipts, session-bound offer evidence validation,
per-buyer creation limits, concurrent reply protection and a 100-message cap.
Notification jobs commit with the enquiry transaction. Notification workers now
support both buyer and supplier queues. The shared enquiry repository is tested
at the repository/worker boundary; the default dashboard and quotation paths
still use legacy storage and have not switched to it.

Verified local synthetic fixtures: typed account conversion and conflict/
checksum rejection; cross-server buyer HTTP login/history/logout; supplier
company-only registration and role isolation; concurrent password changes;
buyer-only Google linking; race-safe guest claims; shared throttles; single-use
and expiring resets; 80 concurrent enquiry replies without loss; message caps,
request replay, notification delivery and website/tenant cursor isolation.

Remaining integration: shared supplier HTTP/session consumers, mobile pairing,
admin account readers, recovery/verification mail workers, onboarding/registry
and encrypted credentials, quotations, orders/reviews/commission repositories,
dashboard read/action paths and complete authenticated load/failover acceptance.
The default server is still the single-writer SQLite/JSON application. No claim
of full runtime migration, configuration-only readiness or Ubuntu deployment is
made by these component results.

Shared mobile authorization is now implemented and tested separately from the
legacy default: `SharedMobileAccess` stores the expiring challenge, hashes both
device secret and approval code, binds approval to a live session of the correct
role, and consumes the challenge while issuing the device session in one
transaction. Mobile HTTP handlers await storage operations. Two application
servers were tested with independent repositories: approval on one server and
exchange/session lookup on the other. Concurrent exchange allows one winner;
revoked approver sessions, wrong roles, cancelled flows and expiry are rejected.
This verifies the HTTP authorization bridge, not a physical-device build or a
complete mobile/dashboard PostgreSQL runtime cutover. Existing phone apps and
Ubuntu were not modified in this stage.

Final validation for this stage: 588 existing/application HTTP regression tests
and 27 real PostgreSQL integration tests passed, with no skips. Added failure
response tests ensure account/mobile APIs and Google callback redirects do not
expose database driver details. The isolated test cluster was stopped; the
pre-existing local PostgreSQL 16 main service on port 5432 remained online.
No production migration, external supplier activation, email delivery, live
billing, physical-device update, GitHub push or Ubuntu deployment occurred.

### Shared order and commission unit of work — 5 December 2026

`SharedAccounts` now persists supplier account records, canonical website claims,
orders, verified event receipts, immutable commission accrual/refund entries,
provider commission receipts/reversals, supplier invoices, reviews and audit
entries in PostgreSQL. It reuses `SupplierAccounts` domain rules within a bounded
transaction-specific instance, not a global JSON snapshot or process cache.
An operation reads at most the relevant account, selected order identities,
their aggregate provider receipts and specific event receipts. Different order
identities can write concurrently; account/agreement mutations take exclusive
account locks. Financial identity writes fail rather than silently skipping a
conflicting supplier ownership predicate.

Per-currency totals are updated with the order, commission and receipt changes
in the same transaction. PostgreSQL NUMERIC totals are returned as decimal
strings; aggregate amounts beyond JavaScript's safe integer range are tested.
Billing checks fail closed if their legacy domain arithmetic cannot safely
represent a balance. Indexed cursor pages bound orders, ledger entries,
commission receipts, invoices and reviews. Read-only administrator reconciliation
compares totals with orders, provider receipts and the immutable ledger in one
SQL snapshot and reports differences without automatically repairing money data.

Shared methods cover flat and researched category agreements, acceptance,
billing terms and credit limits, verified collection setup, activation checks,
paid-sale idempotency, line-specific refunds, completion, purchase-gated reviews,
review moderation and monotonic verified invoice events. An overdue invoice or
uncollected required commission blocks readiness. This does not enable live
provider collection or process buyer funds; buyers still pay on supplier sites.

Order/refund/completion notifications, commission-receipt notifications, invoice
updates and review updates enqueue buyer/supplier jobs inside the financial
transaction. Duplicate paid events do not duplicate order notifications. A
failure injected after financial writes rolls back orders, events, ledger,
materialized totals and notification jobs together. The existing buyer order and
review HTTP handlers now accept this asynchronous repository; tests exercise
those actual endpoints with shared buyer authentication and purchase ownership.

Testing exposed JSONB object-key reordering invalidating the existing legacy
billing/acceptance fingerprints. Account and order snapshot columns therefore
use PostgreSQL JSON, preserving the original serialization; indexed relational
columns provide routing and pagination. This specialized choice follows the
[PostgreSQL JSON storage documentation](https://www.postgresql.org/docs/16/datatype-json.html).
Schema preparation rejects incompatible JSONB financial preview tables instead
of silently reauthorizing or converting their already-reordered agreements.
Financial migration must read the verified original account JSON, preserve
agreement order, and backfill/reconcile totals before any runtime cutover; the
generic JSONB archive importer is not a substitute for that conversion.

Remaining: full supplier dashboard read/action integration, typed financial data
migration, supplier onboarding/credential/registry integration, quotation and
referral/merchant callback integration, admin and collection-worker integration,
and full authenticated application load/failover acceptance. The default runtime
remains SQLite/JSON. No production data, Ubuntu server, live supplier activation
or live billing was changed in this stage.

### Shared onboarding and credential storage — 6 December 2026

`SharedOnboarding` now implements resumable drafts, optimistic form revisions,
website uniqueness, trusted research/authorization/setup recording and setup
invalidation after new research. Draft and website claim locks are acquired in
a consistent order across servers. Registered claims have no expiry; abandoned
unregistered claims expire after 30 days. Removing a registered website from an
active draft does not silently release its historical ownership reservation.
The supplier `SharedAuth` registration hook can bind the draft and permanent
website reservations inside the same account/session transaction. A company
website mismatch rolls the entire registration back. This hook is explicitly
configured by the shared service caller; it does not change the legacy default.

`SharedCredentials` provides explicit-key-ring AES-256-GCM encrypted storage.
Account, website, wrapping key ID and credential revision are authenticated
with the ciphertext. Supplier responses expose only stored status, revision and
timestamp; plaintext reads require a scoped trusted integration context. Writes
and revocation reject stale expected revisions, protecting against concurrent
tabs. Credential changes create a new revision used by `connectionRevision`.
Rotating the encryption wrapping key preserves the credential revision, so it
does not invalidate an unchanged supplier API token. Rotation is bounded,
administrator-only and uses row locking with `SKIP LOCKED`. All readers must
receive the new key ring before rewrapping; old keys must remain available until
every relevant row and server has been checked. No key is silently generated or
retired by this store. Schema preparation needs no encryption key material.

Synthetic PostgreSQL tests cover duplicate website claims and stale edits,
resumed setup and research invalidation, transactional registration binding and
rollback, encrypted storage, per-company/site isolation, ciphertext relocation
rejection, wrapping-key rotation, token revocation and competing replacements.
These stores have not yet replaced the default supplier onboarding and vault
HTTP consumers. Legacy credential conversion, complete registry/driver wiring,
operator approval and the final application storage cutover remain required.
No real supplier key was copied or reencrypted in these tests.

Final check on 6 December 2026: all 588 application regression tests and all 47
PostgreSQL integration tests passed, with no skipped tests. Schema preparation
passed on a fresh isolated database without requiring production encryption
keys. The test cluster was stopped and the existing local PostgreSQL 16 main
service remained online. HTTP bridge tests use separate server instances and
pools within their test process; they are not full multi-process application
load/failover acceptance. The source inventory covers 57 reviewed files. This
checkpoint is local only: no GitHub push, Ubuntu deployment, real credential
conversion, live supplier activation, provider charge or physical-device update.


### Shared registry, buyer commerce and quotations — 6 December 2026

The optional PostgreSQL services now include per-website connection testing and
operator publication, indexed supplier routing, bounded live adapter searches,
session-owned offers and supplier-focused follow-up evidence. Publication and
credential revisions fence stale offers and responses still in flight. Buyer
HTTP handlers can use these services through explicit dependency injection;
the default application storage selection has not changed.

Supplier quotations support private drafts, confirmed sending and withdrawal,
buyer-owned acceptance, immutable agreement snapshots and an encrypted checkout
handoff. Concurrent acceptance reuses one referral. Accepting a quotation does
not create an order or commission. The trusted verified-payment ingress checks
the quoted subtotal before applying the existing transaction-safe commission
rules. A supplier callback or browser pixel is not itself payment verification.

Synthetic tests exercise the actual connector normalizers against controlled
HTTP payloads, two application server instances sharing PostgreSQL, stale focus
rejection, supplier approval changes, referral isolation, quotation retry races,
and commission/refund records. They do not establish compatibility with every
website or production capacity for millions of requests.

Remaining release work: complete the supplier/admin asynchronous HTTP and
dashboard integration; convert and reconcile verified legacy financial,
onboarding, registry and credential data; connect verified merchant reporting
and commission collection workers; enable a guarded shared-runtime startup;
then run full multi-process load/failover, real supplier and device acceptance.
No live supplier, provider charge, GitHub push or Ubuntu deployment was made.

Verification: 590 application regression tests and 60 PostgreSQL integration tests passed with no skips. The shared test command serializes files because worker fixtures share database queues; concurrency within each test remains enabled, including 80 competing replies and worker termination/recovery. The cross-server buyer HTTP test also passed after adding enquiry creation, quotation delivery and acceptance. The inventory now covers 62 approved files. These checks remain component/injected-runtime acceptance, not full deployment acceptance.


### Shared supplier HTTP bridge — 6 December 2026

`SharedSupplierHttp` now bridges shared supplier authentication, owned onboarding
drafts, enquiries, quotations and delivered in-app notifications. It is explicitly
injected through `createPreviewServer({supplierHttpService})`; this is not yet a
complete shared-runtime bootstrap or a change to the default deployment mode.

Supported routes:

| Route | Methods | Behaviour |
| --- | --- | --- |
| `/api/supplier-session` | GET | Public supplier session identity and inbox endpoints |
| `/api/supplier-login` | POST | Company-account password sign-in and secure role cookie |
| `/api/supplier-logout` | POST | Shared session revocation and cookie removal |
| `/api/supplier-change-password` | POST | Current password plus matching new passwords; revoke all sessions |
| `/api/supplier-enquiries` | GET | Supplier-owned cursor page, optional owned website filter, associated quotation window |
| `/api/supplier-enquiries` | POST | Reply, save quotation draft, confirm send or confirm withdrawal |
| `/api/supplier-notifications` | GET, POST | Bounded delivered notification pages and own-notification read acknowledgements |

The supplier session determines account authority; browser-supplied account IDs
cannot select another company. Reads of onboarding data verify the claimed owner
in the same database query. Cross-origin requests, buyer-role sessions, unsupported
methods and out-of-range pages are rejected. Storage failures produce retryable
503 responses without database details or fallback to local account records.
Protected workspace reads are limited to 120 per minute and writes to 60 per
minute per supplier, using shared atomic counters. Authentication retains its
separate existing login limits. HTTP 429 includes a Retry-After header.

Shared enquiry projections now include website, quantity and a reply capability
without exposing the buyer's private account ID. The existing supplier renderer
recognizes this capability. Supplier quotation windows remain bounded to the
latest 100 associated records and are presented chronologically so the existing
latest-quotation controls select the newest record. Notification projections omit
internal job and request metadata. Notification delivery still requires the
existing shared notification worker; a queued job is not advertised as delivered.

This stage has six real PostgreSQL/HTTP tests using two application instances and
independent pools. They cover account and website isolation, retry-safe replies,
quotation delivery/withdrawal, login/password/logout revocation, notification
pagination and ownership, storage failure privacy and cross-instance write limits.
No OpenAI request, real supplier connection, external message or provider charge
was required.

Remaining: registration/recovery/email-verification bridges, complete dashboard
read models and actions, shared private administration, merchant verification and
collection workers, verified legacy conversion and guarded startup cutover. The
default dashboard and static-page authentication guards still use the original
single-writer runtime until that cutover is implemented and tested together.

Verification for this checkpoint: all 590 application regression tests and all 66 shared PostgreSQL integration tests passed, with no skips. The approved source inventory contains 64 files. The bridge remains explicitly injected, and the default single-writer deployment has not been switched. Changes are local only.


### Consolidated shared foundation — 6 December 2026

This checkpoint is not a complete production cutover. The original deployment
entry point still uses its single-writer stores. The new `createSharedServices`
composition is available to explicitly injected application instances and tests.
It checks a writable, compatible database before creating its services. Supplier
registration now claims the owned draft and creates the company account in the
same PostgreSQL transaction. Shared account, catalogue, enquiry, quotation,
mobile-authorisation and notification services share one composition root.

The complete schema command now prepares all implemented shared tables atomically,
including the registry, routing, offers, referrals, quotations, capacity leases
and company-email tokens. A version/fingerprint receipt is committed only after
success. `shared:verify-schema` rejects a missing receipt, a different schema
release, missing critical tables, a read-only primary or incompatible ordered
JSON snapshots. A retained receipt cannot hide financial JSON-to-JSONB drift.

Catalogue searches retain the eight-search per-process guard and additionally
use a shared 32-search limit and two concurrent catalogue calls per supplier.
Leases use database time and unique tokens, expire after a lost process, and
fence offer publication inside its database transaction. Conflicting node limits
fail closed. Capacity-limited calls are identified separately and never mark a
healthy supplier API as unavailable. This admission scope covers catalogue
searches; it is not a claim that every application operation has been load-tested.
The controlled twelve-source test returns nine responsive sources while isolating
three stalled sources under the configured supplier deadline.

Shared supplier HTTP now also supports draft resume/save, company-only signup,
password reset and company-email verification. Draft ownership is checked inside
the save transaction, preventing anonymous edits after an account claims it.
Reset-token creation and encrypted mail scheduling commit together. Mail workers
suppress expired, superseded or consumed links. Verification proves access to
the inbox; it does not publish a website or establish product quality.

`shared:account-mail` runs the dedicated account-email worker after schema
verification. Delivery requires `AGENTIBE_ACCOUNT_MAIL_ENABLED=1`, canonical HTTPS
`AGENTIBE_PUBLIC_ORIGIN`, `AGENTIBE_SHARED_MAIL_KEYRING_FILE`, and SMTP host, port,
from-address and applicable credentials. Key-ring files hold a current key ID and
at most eight base64-encoded 32-byte keys; private file permissions are checked on
Unix. Credentials and links are never printed. SMTP requires verified TLS, bounded
connections and timeouts. Email submission is at least once: deterministic SMTP
Message-ID helps trace retries but cannot guarantee provider deduplication.
Old encryption keys must remain available while their queued jobs remain.
No actual email provider was contacted during verification.

`/api/supplier-finance` supplies bounded order, ledger, collection, invoice and
review pages. Website filtering happens in SQL before pagination, with exact
scoped totals returned as minor-unit strings. Invoices are explicitly company-wide.
This is a shared read-model/API bridge; it does not mean the complete dashboard
presentation and every existing action have switched storage.

The shared boundary rejects unported API and admin routes instead of using local
identity or financial stores. Shared instances cannot start legacy background
workers or inherit the legacy periodic worker timer. Protected supplier HTML
routes check shared sessions. Readiness is explicitly limited to supported shared
routes and does not approve the whole application for production.

Verification now includes two separate Node application processes, rather than
only two servers in one process. An authenticated buyer searches and creates an
enquiry; a supplier reads and replies through the other process; after one process
is killed, committed offers and messages remain accessible through the survivor.
This does not establish database-primary failover or sustained production capacity.
The shared test command creates and removes a separate owned schema for every
test file, retaining intra-test concurrency and eliminating retained-fixture
interference between files.

Remaining implementation gates are still explicit: complete supplier/admin
dashboard consumers and actions, private shared configuration/administration,
verified typed financial/onboarding/vault/registry/referral conversion and
reconciliation, merchant verification and commission-collection workers, and
guarded deployment startup after those routes are complete. Full application
load/database-failover and real supplier/provider/device acceptance must follow.
No Ubuntu deployment, GitHub push, live supplier activation or charge was made.

Final verification: 593 application regression tests, 86 PostgreSQL integration tests and 20 contract checks passed with no skips. Cross-language PHP checks ran with the bundled PHP runtime. The test runner cleaned all 18 owned test schemas. Admission uses independently claimable SKIP LOCKED slots with eligibility, expiry and the fencing token on the same row; repeated simultaneous bursts prove that slots fill without stale-snapshot conflicts. The reviewed inventory contains 70 files. This remains a local checkpoint with the production cutover gates above unfinished.


### 6 December 2026 — shared supplier dashboard core HTTP/UI bridge

The opt-in shared composition now supplies `/api/supplier-dashboard` from
PostgreSQL through `SharedDashboard`. Existing dashboard consumers receive bounded
pages, exact account-wide/scoped aggregates, website connection/test/publication
state, sessions, notifications, enquiries and quotations. Website filters run
before pagination; company support, invoices and preferences remain company-wide.
The public registration-terms route is explicitly allowed; unported private API
routes still fail closed without a legacy storage fallback.

Support cases/replies, supplier responses to admin queries, notification reads,
preferences, quotation drafts/sending/withdrawal, supplier-reported fulfilment,
moderated review responses, commission/billing consent, API-use permission,
credential rotation/revocation, catalogue tests and review requests have shared
handlers. Retry identifiers prevent duplicate ordinary writes across nodes;
edited requests cannot reuse an earlier identifier. Preferences and credential
changes reject stale versions. Credential changes and their notification job
commit together; quotation drafts and retry receipts also commit together.
Passwords and credential plaintext never enter the retry journal. Revocation is
available even after website configuration becomes invalid.

Supplier-reported completion does not verify order completion or unlock reviews.
A review response remains pending moderation. A passed catalogue test and a
request for review do not activate live buyer search. Commission acceptance does
not collect money. No schema change was required for this checkpoint.

Verification: all 593 existing application tests passed, plus the new browser
command retry test passed separately (594 total application cases). All 92
isolated PostgreSQL integration tests passed, with all 19 owned schemas cleaned;
the updated separate-process dashboard/recovery and registration tests also
passed after the final route change. All 20 cross-language contract checks passed,
with no skipped tests. A local headless Edge check logged in and visited all nine
supplier tabs, submitted a support request, saved preferences and navigated the
mobile menu without JavaScript errors. Billing and push controls returned the
expected explicit 503 responses, so this is not whole-dashboard acceptance.
The approved source inventory now covers 73 files.

Remaining shared-runtime ports include new website assessment/setup and installer
actions, advanced business-research workers, automatic billing and push controls,
and private admin consumers/configuration/actions. The production entrypoint still
uses the existing single-writer runtime by default. Historical data migration and
reconciliation, verified merchant-event and collection workers, full load/database
failover testing and real supplier/provider/device acceptance remain required.
This checkpoint was local: no GitHub push, server deployment, live activation,
payment collection, real email delivery or physical-phone update was performed.


### 6 December 2026 — shared website declaration and API setup

The shared supplier HTTP bridge now handles `/api/supplier-setup`; dashboard
actions also handle public technology identification, offering declarations and
researched platform confirmation. Setup uses authenticated website ownership,
the registered business country/name, current read-only API consent and current
website commission acceptance. Client-supplied account IDs cannot choose the
owner. Categories and offering groups must match confirmed declarations or
source-backed research claims. A separate API origin still requires review.
Ordinary draft saves cannot bypass the platform-confirmation route.

Configuration, draft revision, commission/category synchronization and routing
invalidation commit in one PostgreSQL transaction. Failure rolls them all back.
Repeating an unchanged setup does not invalidate it. A changed website requires
a fresh matching test and review; another website’s published configuration,
credential and routing remain intact. No setup handler installs remote code,
creates a supplier API or publishes live search access automatically.

Public technology identification runs outside the draft transaction with four
global leased slots, a per-website cooldown and a bounded request deadline. Its
result must pass the lease fence before being saved. Detection stays provisional:
it neither changes a confirmed platform nor resets an existing API configuration.
It does not provide business/scam verification or replace AI assessment.
The browser credential-revocation action now sends the website credential version
so stale sessions cannot revoke a newly rotated credential accidentally.

Verification: 594 application tests passed. The final isolated PostgreSQL run
passed all 102 integration tests with zero skips and cleaned all 20 owned schemas.
Ten new tests cover setup ownership, permission/category/origin checks, rollback,
commission consent, service mapping, source-derived groups, identification limits
and fencing, authenticated HTTP and two-website isolation. The local headless Edge
dashboard smoke check again visited nine tabs, submitted support, saved settings
and exercised the mobile menu without JavaScript errors. Unported billing/push
controls still returned explicit 503 responses. The source inventory covers 74
files; no shared schema change was required.

An earlier integration run had one intermittent account-mail fixture failure
('jobs did not drain'). Its isolated rerun and the final full run passed; the
failure has not been reproduced or attributed to a production defect. The fixture
now includes non-sensitive job state, attempts and error codes in a failure, so
a recurrence can be diagnosed rather than hidden. This is not proof that the
original intermittent failure is resolved.

Release remains blocked on the shared private-admin/configuration consumers,
AI assessment/research and remaining installer routes, automatic billing and push
controls, verified merchant/collection workers and reviewed migration/reconciliation.
Guarded production startup, full authenticated load/database failover and real
supplier/provider/device acceptance remain required. Default startup continues
to use the existing single-writer runtime. This is a local development checkpoint,
not a configuration-only release: no GitHub push, Ubuntu change, real email,
live supplier activation or charge was made.


### 6 December 2026 — shared browser notification subscriptions and delivery

The opt-in shared composition now handles `/api/role-push` for Buyer Bot and
Seller Bot. An authenticated user receives normal enabled/configuration-required
status instead of the previous unsupported-route response. Role selection never
accepts the other role’s session or an admin role. POST operations enforce the
same-origin/JSON boundary and a shared per-account request limit.

Subscriptions are stored in existing shared-document tables, encrypted with
AES-256-GCM and bound to the role, user, endpoint digest and encryption-key ID.
A separately locked endpoint claim prevents silent account/role takeover.
Owner locks enforce the ten-device cap across processes. Provider endpoints and
subscription keys pass the existing allowlist validator. No schema change was
required. Unsubscribe remains available when delivery is disabled.

The dedicated `shared:notifications` worker can now commit bounded per-device
push jobs with an in-app notification. Both writes and notification-job completion
roll back if scheduling fails. Delivery rechecks the subscription revision and
current shared session before contacting the provider. Logout, password-change
session revocation, unsubscribe and re-enablement suppress stale queued deliveries.
Provider 404/410 responses remove only the matching old revision, preserving a
newly re-enabled device. Retryable provider failures stay in the leased worker
retry/dead-letter workflow. Receipts and provider payloads contain generic activity
information, not buyer chat, quotation or order details.

Configuration: use the same push encryption key ring in the shared web factory’s
`pushKeyRing` option and the worker’s private `AGENTIBE_SHARED_PUSH_KEYRING_FILE`.
The file follows the existing restricted key-ring format. Set
`AGENTIBE_PUSH_ENABLED=true`, `AGENTIBE_VAPID_SUBJECT`,
`AGENTIBE_VAPID_PUBLIC_KEY` and `AGENTIBE_VAPID_PRIVATE_KEY` consistently on web
and notification-worker processes. Enabled workers refuse invalid configuration;
otherwise the existing in-app notification path continues without push delivery.
Default application startup remains the existing single-writer runtime; these
shared configuration instructions do not enable a production runtime cutover.

Web Push is an external side effect with at-least-once retry semantics, not an
exactly-once guarantee. The service worker’s generic notification tag coalesces
alerts. Revocation is checked before sending; a request already in flight cannot
be recalled. Actual browser/OS delivery and permission behavior require device
acceptance. This change does not implement native FCM/APNs notifications.

Verification: 594 application tests passed with no skips. The full isolated
PostgreSQL run passed 111 tests and cleaned all 21 owned schemas; the final focused
push suite passed all 10 cases, including the subsequently added supplier-role
case (112 distinct integration cases now exist). Tests cover encrypted storage,
cross-node endpoint ownership and device caps, missing consent/configuration,
provider expiry, revision races, session suppression, atomic outbox rollback and
the authenticated HTTP boundary. A real local headless Edge run again visited
all nine dashboard sections, saved support/preferences and exercised mobile
navigation without JavaScript errors. Push controls no longer returned 503;
the unported supplier billing controls still did. Inventory covers 75 files.

The prior temporary website-setup database was stopped successfully at the start
of this stage. No actual push provider was contacted: tests injected a fake sender.
No GitHub push, Ubuntu deployment, real-device update, live supplier activation,
real email or commission collection occurred. Shared admin/configuration,
remaining research/installer/billing routes, merchant verification/collection
workers, migration/reconciliation and full load/failover/device acceptance remain
release gates. This checkpoint is not a configuration-only production release.


### 6 December 2026 — shared private administrator account security

The opt-in shared factory now includes `SharedAdminAuth` and its account/security
HTTP bridge. Administrator identities, challenges, sessions, recovery-code digests
and security audit records use PostgreSQL shared documents, separately from buyer
and supplier identities. Buyer/supplier cookies and Google identities cannot grant
admin access. Public administrator registration is unavailable.

Passwords use the existing scrypt work parameters and a shared two-slot admission
limit. Password/address and factor attempts are counted durably. Every new
administrator must enroll an authenticator after password verification; setup QR
images are generated locally. Enrollment secrets and persistent authenticator
secrets are AES-256-GCM encrypted with distinct purpose/identity binding and key
IDs. Login challenges expire after five minutes, allow five failed factor attempts
and are consumed transactionally. TOTP counters prevent replay across nodes;
recovery codes are stored only as digests and consumed once under an identity lock.

Shared sessions expire after 30 minutes without authenticated activity and eight
hours at most. Password changes and operator status/role changes invalidate old
sessions and challenges through account-version changes. Reauthentication is
required for protected changes. Recovery-code rotation, sign-out-other-sessions,
bounded active-session listing and owner-managed operator changes are available.
Concurrent operator changes preserve a last active owner; stale edits reject.
Malformed expiry state fails closed. Sensitive HTTP responses use Secure,
HttpOnly, SameSite=Strict cookies and the existing no-store response policy;
session bearer tokens never appear in JSON responses.

The trusted interactive provisioning command is
`node scripts/shared-admin-account.mjs admin@example.com --role=operations`.
It requires the existing reviewed shared schema, `AGENTIBE_SHARED_DATABASE_URL`,
the private `AGENTIBE_SHARED_ADMIN_KEYRING_FILE`, and verified TLS/optional
`AGENTIBE_SHARED_CA_FILE` for a remote PostgreSQL connection. Use the same admin
key ring as the factory’s `adminKeyRing` option. It prompts twice with hidden input,
refuses piped passwords and never puts the password into a command argument or
environment variable. The first identity becomes an owner; no login session is
issued by provisioning. This command does not enable the still-gated admin GUI.
Existing legacy administrator records are not automatically imported.

Verification: all 595 application tests passed with no skips. The full isolated
PostgreSQL suite passed 123 tests and cleaned all 23 owned schemas; the final
focused admin suite passed all 13 tests after additional malformed-state and
authorization-lock checks (125 distinct integration cases now exist). These
checks cover competing provisioning/recovery use, MFA and challenge replay,
durable failed attempts, idle/absolute/version revocation, account-role boundaries,
password and recovery-code changes, current/other sessions, stale edits,
last-owner retention, secure HTTP cookies and HTTPS/same-origin enforcement.
A separate application test verifies that provisioning rejects piped credentials.
The isolated test runner now accepts exact test filenames while retaining fresh
owned schemas and cleanup, so focused reruns do not reuse historical fixtures.
The approved source inventory covers 78 files. No DDL/schema-version change was
needed for these document-backed records.

This completes the shared administrator account/security bridge, not the whole
shared admin workspace. `/admin` and `/api/admin/dashboard` remain gated; settings,
SMTP/email templates and provider consumers, admin support/finance read models,
remaining research/installer/billing routes and operational workers still need
integration. Authenticator replacement keeps the existing factor active until the new one is
confirmed, then revokes old sessions and recovery codes. Admin email recovery
remains unported. Full migration/reconciliation, deployment startup and
load/failover/provider/device acceptance also remain release requirements.
Default application startup remains the single-writer runtime. No GitHub push,
Ubuntu update, real administrator creation, email, charge or supplier activation
was performed. This remains a local checkpoint, not a configuration-only release.


### 6 December 2026 — shared configuration, managed SMTP and Buyer Google sign-in

The shared admin bridge now handles `/api/admin/configuration`. Platform profile,
Buyer Google settings, SMTP, outbound permission and email-template storage use
PostgreSQL shared documents. The adapter reuses the existing configuration
validation domain without constructing its SQLite store. Secrets are separately
AES-256-GCM encrypted with configuration-section/key-ID binding and never returned
in settings responses. Configuration writes, dependent permission changes and
private audit records commit together; revision checks reject stale edits.
Writes require a current owner session and recent password/MFA proof. Auditor
reads are redacted and their forms are read-only. A 428 response requests the
existing client reauthentication flow instead of leaving the form unusable.

SMTP verification uses a shared concurrency lease, bounded public-DNS resolution,
a pinned public destination, TLS hostname/certificate verification and request
deadlines. No message is sent during verification. A changed revision or lost
lease cannot commit a stale success. Editing SMTP removes verification and
revokes the stored outgoing permission. The managed account-mail sender rechecks
permission and revisions before contacting SMTP; the web runtime’s explicit
`mailEnabled` gate also remains mandatory. A saved setting cannot bypass it.
The sender uses deterministic job Message-IDs, disables file/URL access and
records SMTP submission rather than claiming inbox delivery. SMTP is an external
side effect: an unknown outcome can be retried and is not an exactly-once promise.

The supplier password-reset and company-email-verification outbox now accepts the
managed sender, checking permission before creating tokens and again at delivery.
Explicitly injected senders retain their existing `mailEnabled` behavior. The
account-mail worker can select managed settings with
`AGENTIBE_SHARED_MANAGED_MAIL=1`; this mode requires the same private
`AGENTIBE_SHARED_ADMIN_KEYRING_FILE` as the web factory’s `adminKeyRing`, the
existing `AGENTIBE_SHARED_MAIL_KEYRING_FILE` matching `mailKeyRing`, and the
canonical `AGENTIBE_PUBLIC_ORIGIN`. Keep the same managed mode and keys across
nodes. Managed-setting failures do not fall back to environment credentials.
The old environment-selected worker remains an explicit alternative for existing
deployments, not a second automatic source of authority.

Buyer Google sign-in now reads shared settings and stores encrypted, expiring
OAuth state/nonce/PKCE context in PostgreSQL. A callback on a different node can
complete the transaction. Row locking consumes a state once before provider
exchange; duplicate callbacks cannot exchange the code twice. Existing RSA
ID-token signature, issuer, audience, expiry, verified-email and nonce validation
is reused. Config revisions are checked before and after the exchange; settings
rotation, disablement and expired or mismatched state reject the login. Google
still cannot authenticate suppliers or admins. Public configuration failures use
a generic retryable response rather than private vault/provider details.
Existing Google settings are not silently read from legacy SQLite or `.env` by
this shared consumer. The Google provider’s authorised callback and the server’s
canonical HTTPS origin must match the saved callback during configuration.

An explicit `adminWorkspaceEnabled: true` factory option enables a limited
configuration/security admin shell using the existing layout. Its `/admin` page
uses shared admin sessions instead of the legacy admin guard. The overview has
database-derived counts and names the unavailable operational tools. Navigation
exposes only overview, configuration and personal security; configuration exposes
only connected sections. Unsupported links/intake controls are removed or disabled.
Incoming email intake is rejected by the backend, not falsely enabled. Templates
are marked as a saved/previewable library; support/commission-template sending is
not wired by this change. The full supplier/buyer directories, inbox, financial
and approval tools are not being represented as complete. The shell remains off
by default, and normal application startup is still the single-writer runtime.

The shared sign-in path now uses one trusted client-address helper. Only a local
canonical-host proxy can supply a single validated `X-Real-IP`. Buyer, supplier
and Google sign-in attempts no longer necessarily share one loopback-proxy rate
bucket. Direct remote clients, other hosts and invalid/multiple address headers
cannot override their socket address. The configured reverse proxy must overwrite
these headers and apply its trusted edge/client-IP policy; the helper does not
trust arbitrary forwarding headers from the internet.

Browser verification used a fresh owned PostgreSQL schema, a local simulated HTTPS
reverse proxy and an isolated headless Edge profile. It visited overview,
configuration, Google, SMTP, templates and security, saved profile/SMTP/permission
forms, performed a mocked SMTP verification and previewed a template. There were
no JavaScript errors or failed HTTP responses. Desktop and 390px mobile layouts
were inspected; the mobile document did not overflow its viewport. All provider
traffic was mocked: the browser run verified one simulated SMTP connection and
sent zero messages. No real Google account, SMTP account or external provider was
contacted. The test schemas were owner-checked and removed.

Remaining release work includes the full shared admin operational read models and
actions, signed incoming/support email, remaining installer/research/billing
consumers, merchant verification and commission-collection workers, reviewed
historical migration/reconciliation and guarded startup. Expired-state retention,
full load/database-failover and real supplier/provider/device acceptance also
remain operational gates. No GitHub push, Ubuntu update, supplier activation,
real email, real Google sign-in or charge was performed. This is not yet a
configuration-only production release.

Final checkpoint verification: 600 application tests and 144 PostgreSQL integration tests passed, with no skips in either suite. The PostgreSQL runner removed 25 owned isolated schemas. The source inventory matched 83 approved files. No database DDL or schema fingerprint changed in this phase.

Protocol references checked on 6 December 2026: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect) for state, nonce and token validation; [Nodemailer SMTP](https://nodemailer.com/smtp) for TLS hostname verification and the distinction between connection verification and message delivery.

### 6 December 2026 — shared support, complaints and temporary-state cleanup

The opt-in shared workspace now connects its support screens to PostgreSQL,
instead of returning empty operational lists. `SharedSupport` and
`SharedSupportHttp` handle these routes without falling back to SQLite/JSON:

| Route | Connected behavior |
| --- | --- |
| `GET /api/buyer-support` | Private buyer conversations, cursor page and bounded recent purchase choices |
| `POST /api/buyer-support` | Open a question/complaint or reply to an owned open conversation |
| `GET /api/admin/inbox?area=support` | Buyer questions and supplier support tickets |
| `GET /api/admin/inbox?area=complaints` | Buyer supplier reports, including reports before purchase |
| `GET /api/admin/inbox?area=queries` | Supplier correction requests and supplier responses |
| `GET /api/admin/inbox?area=audit` | Permission-protected administrative audit pages |
| `GET /api/admin/directory?role=supplier` or `role=buyer` | Permission-protected account metadata, email cursors and exact-email search |
| `POST /api/admin/action` | In-app reply, supplier correction request, recorded query resolution and supplier restriction |

Admin pages contain 25 records with server-side next/previous cursors, rather
than fetching the whole support history. Conversation identity includes the
channel, tenant and case ID. Writes require request IDs; retries return the
original result, while reuse for a different action conflicts. Expected revisions
reject stale replies. Case, audit, command journal and notification enqueue commit
together. Identity locking prevents an operator-role change from racing a write.
Auditors may read but cannot reply. Finance operators cannot read support content.
Each actor may commit at most 120 new support updates per 15-minute database-time
window; idempotent retries do not consume another update. Requests and messages
are bounded, and a case is limited to 50 follow-up messages.

Buyers can select a recent purchased supplier or enter its connected HTTPS
website before purchase. Exact website ownership is resolved through the indexed
registered-website table; this does not crawl a website or retrieve a global
supplier directory. Unknown websites are rejected. Optional order links must
belong to that buyer and the selected supplier. A report without a verified linked
purchase is explicitly not marked purchase-linked. The purchase chooser contains
only bounded recent records, and older conversations remain cursor-accessible.

An admin can reply to a supplier ticket or buyer conversation, close a case,
request a supplier correction, inspect the existing supplier dashboard response
and record a reasoned resolution. Only the written correction request is shared
with the supplier: the buyer's private conversation is not forwarded. The
resolution choices are no breach, warning or correction required. API-approval
decisions remain separate. A complaint alone is not proof of misconduct or a charge.

The supplier/buyer directories use the existing `(role,email)` unique index for
25-account cursor pages and exact email lookup. They select account metadata and
an explicit registration-field allowlist: password hashes, salts, draft tokens,
private chat and credentials are excluded. Supplier records show participation
status and current account revision. Buyer records show joined date and email
verification without invented usage counts.

Authorised owner/operations users may separately suspend or remove supplier
participation after recent password/MFA proof, an explicit confirmation, a reason
and an optimistic account revision check. Account status, disabled catalogue
connections/routing, notification enqueue and audit records commit together.
Concurrent retries are idempotent; an audit failure rolls the entire restriction
back. Existing orders, commissions, support records and supplier login remain
available. Reinstatement is not exposed as a shortcut: it requires a separately
reviewed approval workflow. No administrative action here charges or withdraws money.

Notifications contain a generic private-workspace prompt, not the conversation
text. They are enqueued for the existing shared notification workers. Replies
are available immediately in-app; neither this action nor the browser check sends
email. Signed incoming email, support-email delivery and full commission/admin
operations remain separate release work. The shared admin shell still requires
`adminWorkspaceEnabled: true`; the ordinary startup remains the existing
single-writer runtime. Its connected navigation now includes supplier/buyer directories, support,
complaints, queries and audit alongside configuration/security. Unsupported admin operations
continue to fail closed.

`SharedRetention` adds an explicit cleanup command:

```sh
node scripts/shared-operations.mjs cleanup --batch-size 250
node scripts/shared-operations.mjs cleanup --apply --batch-size 250
```

Use the configured shared PostgreSQL environment and reviewed migrated schema.
The first command is a dry run. Applying removes at most the configured number
per allowlisted target (1–1000). Expired sessions, reset/email tokens, mobile
authorizations, OAuth state and admin challenges/sessions retain a one-day grace
period after expiry. Expired rate-limit buckets and orphan admin-session-owner
links are also eligible. Active and malformed-timestamp state is retained.
Concurrent cleanup skips locked working rows. Counts are bounded per target,
not a global backlog count; repeat bounded runs through an operator-configured
scheduler when needed. This change installs no production scheduler.

Cleanup never deletes suppliers, orders, commission entries, support history,
audit history, idempotency journals, merchant evidence or job histories. Those
need separately reviewed retention policies. No schema DDL or schema fingerprint
changed in this phase. Authentication-state cleanup therefore does not establish
a complete data-retention policy or prove million-request throughput.

Browser acceptance used synthetic buyer/supplier/admin accounts in an owned
isolated schema and a fresh Edge profile. It exercised website-based complaint
creation, admin reply, supplier correction request and buyer reply visibility.
The browser also checked supplier email lookup, supplier suspension and the buyer
directory. Desktop and 390px mobile screenshots were inspected; the mobile document fit the
viewport. There were no JavaScript errors or failed HTTP requests, and no emails
or real provider requests were sent. Integration tests additionally cover two
database pools, tenant isolation, purchase ownership, duplicate requests,
concurrent reply conflicts, atomic audit rollback, shared rate limiting,
metadata-only directories, recent MFA for restrictions and atomic routing shutdown.
Cleanup tests cover dry runs, bounded competing workers, locked-state isolation
and preservation of real typed order records and business documents.

The remaining engineering scope is still material: API publishing actions,
commission/merchant workers,
signed incoming email, remaining installer/research consumers, reviewed historical
migration/reconciliation and guarded startup/cutover. Full authenticated load and
database-failover acceptance plus real supplier/provider/device/store-release
validation remain required. This checkpoint is not configuration-only and is not
production-release approval. No GitHub push or Ubuntu changes were performed.

Checkpoint verification: 600 application tests and 161 PostgreSQL integration tests passed, with zero failures or skips. The complete PostgreSQL runner cleaned 27 owned isolated schemas. A final focused 13-test support run also passed, including malformed/oversized JSON and a 3,000-character multilingual message. The reviewed source inventory contains 86 files. No live supplier, payment provider, email service or device acceptance was performed.

### 6 December 2026 — administrator-controlled supplier commission rates

The private admin dashboard now has a **Commission rates** workspace in both
the normal single-writer application and the opt-in PostgreSQL workspace.
Owners and finance operators can search by exact company email, inspect the
supplier's current agreement and publish revised percentages. Auditors have
read-only access; support and operations roles cannot edit rates.

For an existing category schedule, the editor changes one website/offering rule
at a time. It supports a standard percentage and a separate wholesale percentage
for goods. Services, vehicles, property and land have no wholesale field. An
offering marked for rate review can receive an explicitly approved rate through
the same control. For an existing flat agreement, the editor changes its flat
percentage while retaining the agreement currency and eligible basis. The editor
does not silently convert flat agreements into category schedules or vice versa.
Suppliers without a prepared agreement complete website/commission setup first.

Percentages are entered as decimal strings and converted exactly to integer
basis points. Supported values are 0.01% through 100.00%, with up to two decimal
places. Exponents, negative/zero rates, floating-point JSON values, excess decimal
precision and rates above 100% are rejected. These are configurable supplier
terms, not claims of a universal or externally mandated commission rate.

Each write requires an explicit confirmation, a reason/policy reference and
recent password/MFA proof. The current agreement fingerprint prevents stale or
concurrent edits from overwriting newer terms. Category edits also verify that
the prepared supplier offerings still match the current schedule. PostgreSQL
writes use the same draft-before-account lock order as supplier setup, and commit
the agreement, account audit, administrative audit, idempotency record and generic
supplier-notification enqueue together. An audit failure rolls the change back.
Exact retries return the existing PostgreSQL command result; changed retry bodies
conflict. The single-writer implementation uses its existing serialized account
queue and durable account audit, rejecting stale retries rather than applying a
second revision.

The dashboard displays the latest 20 agreement versions and rate decisions,
including the operator identifier, date and reason. Older account audit and
agreement records are retained under the existing storage model. A category
revision updates the existing server-owned override so later supplier setup
refreshes preserve the configured rate. It does not rewrite other websites'
unchanged accepted agreements.

Affected suppliers must accept revised terms before new referrals can use them.
Applicable billing/provider authorisation remains a separate requirement. Existing
sales, accepted historical referral snapshots and refund calculations retain
their original rates. This control neither takes buyer payments nor collects,
withdraws or automatically enables supplier commission charges.

The endpoint is `GET/POST /api/admin/commission-rates`. Read selectors use exactly
one of `supplierEmail` or `supplierId`. Write actions are `set_rule` and `set_flat`,
with the displayed `expectedFingerprint`, decimal `ratePercent`, optional goods
`wholesalePercent`, `reason` and `confirm: true`. Shared writes additionally use
the existing request-ID command journal. Authentication comes from the private
admin session; client-supplied actor roles cannot grant access. Google sign-in is
unchanged and remains buyer-only.

Validation: 607 application tests and 166 isolated PostgreSQL integration tests
passed with zero failures/skips. The database runner removed 28 owned schemas.
Tests cover exact rate parsing, flat/category revisions, per-website acceptance,
concurrent edits, historical sale/refund/referral preservation, role restrictions,
MFA and atomic audit rollback. Synthetic browser acceptance exercised company
lookup, standard/wholesale editing, decision history and desktop/mobile layout.
No real supplier, payment provider or email service was contacted. Live collection
remains disabled unless separately configured and authorised. This phase changes
no database DDL or schema fingerprint and is not full production-release approval.

### 7 December 2026 — homepage-to-account conversion journey

The homepage demonstration now ends with role-specific next steps. Buyers can
open Buyer Bot with their edited brief or create a buyer account; suppliers can
start the existing company/website connection journey or sign in. The closing
homepage section also links directly to buyer account creation and supplier
sign-in. These routes use working account services as the registration/lead
capture path. No separate marketing waitlist, launch-email subscription or
automatic availability notification is claimed by these controls.

The demonstration remains explicitly illustrative. It does not fetch offers,
contact a supplier, assess a company or make a purchase. Continuing copies only
the visitor's requirement, quantity/scope, budget target, sourcing choice and
optional technology preferences into an editable buyer draft. Fictional offers,
supplier identities and sample prices are not treated as real results.

The handoff uses same-tab session storage, expires after 15 minutes and is consumed
once. It is retained across buyer registration/sign-in, then populates Buyer Bot
for review. The local/foreign choice and selected supplier country are preserved.
No request text is put in the navigation URL or automatically submitted to the
search, AI, enquiry or handoff APIs. Invalid, future-dated, expired and oversized
handoffs are discarded. Storage errors leave ordinary navigation usable. The
signup link explicitly opens the existing buyer signup form, including its
password-confirmation controls, rather than opening the sign-in form first.

The account FAQ now describes guest access, continued searches, saved search
history and private support without claiming that implemented account services
are still being integrated. Google remains conditional on configuration. The
verification explanation describes scope/date and avoids a guarantee of quality
or fulfilment. This copy does not certify the deployed Ubuntu configuration,
supplier coverage or actual transaction conversion rates.

Local browser acceptance used an in-memory buyer database, synthetic email and
an isolated Edge profile. It exercised a service demo, actual buyer account
creation, the draft arriving in Buyer Bot, supplier-mode links and a 390px layout.
The browser observed zero automatic search/brief/chat/handoff requests and no
JavaScript errors. Desktop/mobile screenshots were inspected. No external email,
OpenAI call, live supplier request or deployment was performed.

Checkpoint verification: 611 application tests passed with zero failures or skips. The reviewed source inventory matches 97 files. No database schema, commission logic or provider configuration changed in this homepage phase. The Ubuntu deployment and GitHub remote were not updated.

## 2026-12-07 — Interest capture, contact and draft legal disclosures

This stage supersedes the previous checkpoint's absence of a separate waitlist.
The homepage now captures buyer briefs, platform/role waitlist requests and founding
supplier applications with explicit, purpose-specific consent. Submission is not
registration, supplier approval, a confirmed match or an email delivery promise.
Visitors receive a withdrawal control after submission; withdrawal removes contact
and request content while retaining technical deduplication/security records.

The private admin Interest & waitlists section provides bounded pagination,
contact/request details and revision-checked contacted/closed decisions. Support,
operations and owner roles can manage requests; auditors can read them. Finance
access alone does not grant access. SQLite and shared PostgreSQL implementations
include duplicate prevention, shared rate limits where applicable, and audit records.
Automatic brief emails and supplier-match alerts are not connected to these requests;
operators must follow up manually through an appropriately configured channel.

The user approved support@agentibe.com and confirmed that the company is not yet
registered. Public legal drafts use the clearly labelled placeholder Agentibe Project.
No registered address or jurisdiction was invented. Privacy, terms and supplier
commission drafts require final operator details and legal review before launch.
Publishing the address does not verify mailbox delivery or configure SMTP.

Aspirational million/billion audience counters were removed. Primary buying and
business connection actions are consistent. Platform release waitlists retain honest
release status. Country selection uses names; browser-region currency hints remain
editable. Location permission is requested only after an explicit visitor action.

Existing responsive WebP assets were already modest in size and were retained.
Public images have bounded browser/shared cache headers; HTML, APIs and private
responses retain no-store boundaries. Public canonical metadata uses HTTPS outside
loopback. These changes do not configure Cloudflare rules or replace production
origin configuration.

Verification: 618 application tests and 171 isolated shared PostgreSQL tests passed
with zero failures or skips; 29 owned test schemas were cleaned. Five local mobile
packaging/transport tests passed. Browser checks covered waitlist submission and
withdrawal, founding supplier capture, buyer brief capture, named countries, draft
legal pages, private admin review and a 390px layout. No JavaScript errors, automatic
geolocation calls or outgoing emails were observed. Desktop/mobile screenshots
were inspected. These are not signed app builds or real-device release acceptance.

Current GitHub action versions and Android SDK package names were checked against
official sources; no confirmed workflow defect justified changing them. Hosted CI
run logs were not available. No GitHub push, Ubuntu deployment, external supplier
request, email-provider delivery test or Cloudflare configuration change occurred.

Research references: Cloudflare's cache behavior documentation
(https://developers.cloudflare.com/cache/concepts/default-cache-behavior/), the ICO's
privacy-information checklist (https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/what-privacy-information-should-we-provide/),
and Android's SDK setup documentation
(https://developer.android.com/about/versions/17/setup-sdk). These inform technical
and draft disclosure decisions; they do not establish worldwide legal compliance.

### 2026-12-07 — Contact rendering and saved-request clarity

Separated the legal-page logo from a labelled contact address. Public contact links
use Cloudflare's documented email_off HTML exclusion so they do not depend on an
injected email decoder. The original source address was already correct; live
Cloudflare rewriting was not independently reproduced. Reference:
https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/

Successful interest submissions now show Saved, the submitted contact email, and
an explicit statement that no confirmation email is sent automatically. The address
is assigned through textContent. Withdrawal and duplicate-retry behavior remain.
The privacy draft explains this visible confirmation. No future notification is
promised and no outbound mail integration was added.

Ten focused tests passed. A 390px browser check verified the contact link, saved
email confirmation, successful submission and withdrawal without JavaScript errors.
The modal was exercised directly; this check did not repeat the full demo journey.
Cloudflare edge rendering still requires checking after deployment.

### 2026-12-07 — Public discovery and structured metadata

Added GET/HEAD sitemap.xml and robots.txt responses using the same configured
public origin as canonical metadata. The sitemap contains only the explicit core
public-page allowlist: homepage, Buyer Bot, Seller Bot, apps, API guide and contact.
Draft legal pages and private account/admin pages remain noindex and are excluded.
They are not robots-blocked, so crawlers can still read their noindex instructions.
No generated lastmod date, registration details, ratings or search action is invented.

The server-rendered homepage includes Organization (public Agentibe project brand,
URL, contact email and existing description) and WebSite JSON-LD. No legalName or
registered address is asserted. FAQ rich-result markup and llms.txt were not added
as ranking tactics. Existing homepage/role metadata, HTTPS assets and HTML headings
were retained. Sixteen focused HTTP, metadata, interest and cache tests passed.
The source inventory matches 108 approved files. Search Console submission, live
Google URL Inspection and post-deployment edge verification remain operator steps.

Research: Google's site operator is not an exhaustive index count:
https://developers.google.com/search/docs/monitor-debug/search-operators/all-search-site
Sitemap guidance does not guarantee indexing:
https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
Organization metadata guidance:
https://developers.google.com/search/docs/appearance/structured-data/organization
Google states llms.txt is not used to improve Google Search visibility:
https://developers.google.com/search/docs/fundamentals/ai-optimization-guide

### 2026-12-07 — Homepage spacing and sample-entry polish

The homepage footer now separates contact links explicitly and excludes its support
email from Cloudflare rewriting. Workflow role labels have literal whitespace in
both static HTML and generated markup. Role-card actions use quieter text links;
the duplicate action inside the illustrative purchase plan was removed while the
grouped demo continuation and hero/closing actions remain.

An always-visible Try a sample in Buyer Bot link saves a fixed, editable office-chair
brief and navigates to /buy. It bypasses the optional demonstration form, sends no
search or enquiry, and puts no request text in the URL. It uses the existing
15-minute same-tab draft mechanism. A brief supplier paragraph links to the API
guide and distinguishes authorised platform APIs from compatible custom connectors;
it makes no untested feed or universal zero-code connection claim. Legal draft
labels remain because operator registration and policy completion are pending.

Seventeen focused tests passed. A 390px browser check verified footer and workflow
spacing, no horizontal overflow, and the visible sample link with empty/invalid demo
fields. Navigation handed off the correct local-sourcing draft, with zero automatic
POST requests or JavaScript errors. The destination was intercepted to inspect the
handoff; existing Buyer Bot draft consumption was not reimplemented in this stage.
