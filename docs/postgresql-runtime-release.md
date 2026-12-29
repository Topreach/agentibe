# PostgreSQL runtime and release gates

Current deployment evidence and follow-up: the [29 December implementation register](launch-implementation-2026-12-29.md) and [shared backup operations guide](shared-backup-operations.md) supersede historical assertions below about which service is authoritative. User-supplied Ubuntu checks on 28 December confirmed both shared services running the same pinned release and the web process using `agentibe_cutover`, schema 4. Do not rerun the initial SQLite cutover based on an older paragraph in this register.

Updated 8 December 2026. The shared core now includes supplier pairing/research, buyer search and grounded AI, order reporting, commission billing, admin review and explicit web/worker startup. This does **not** certify the entire application for production, prove million-supplier capacity, or authorize an immediate database cutover.

## Implemented in this revision

- Supplier reports use signed raw bytes, timestamp checks, durable event identity and a bounded verification queue. A report does not accrue commission. An approved supplier order API must independently confirm the referral, order, transaction, amounts and selected line. Duplicate ledger events are idempotent across workers. Shopify and WooCommerce paid-order mappings reuse the existing native normalizers; native refund/fulfilment proof still requires an approved universal confirmation endpoint.
- Supplier payment methods are obtained through hosted provider setup and stored encrypted. A current commission/billing agreement and explicit automatic-collection consent are required. Monthly statements freeze eligible balances after the review period, using integer minor units. A committed submission marker precedes the provider call. An unknown result enters reconciliation and is never automatically submitted again. Failed payments require operator/supplier action; this release deliberately does not automatically retry a failed charge.
- Stripe uses an encrypted PostgreSQL journal. Signed billing notifications queue authoritative provider lookups. Provider-confirmed cumulative commission refunds apply only the new delta; disputes pause new referrals pending reconciliation. Buyer money never passes through Agentibe.
- Private admin can approve a current known-item connection test, activate read-only discovery, pause it, moderate reviews, reconcile independently verified receipts, change commission rates, propose monthly billing terms, and manage collection mode. Existing role permissions and recent password/MFA checks protect sensitive actions. Company email verification is still required for publication. Commercial handoff additionally requires an approved/tested order source and a current commission mandate.
- The explicit launcher is `node scripts/shared-server.mjs` (or `npm run start:shared`); `npm run shared:business-worker` selects the worker role automatically. `AGENTIBE_PROCESS_ROLE=web` or `worker` selects the process. It never falls back to SQLite. It validates PostgreSQL, schema and a private authenticated key ring, binds the web process to loopback, and shuts down gracefully. Production readiness requires a recent shared worker heartbeat. Schema is version 4 (geo coordinates on supplier routing).

## Private configuration

See `deploy/shared.env.example` and the two systemd templates. They are templates, not installed services. Verify that the `agentibe` system user exists, can read application files and the private key ring, and that `/usr/bin/node` is the correct Node binary. The environment file must be root-owned and mode 0600; the key-ring file must be a regular, non-symlink file, mode 0600 and readable by the service account. A key ring contains `current` and up to eight base64 32-byte keys. Preserve old keys while encrypted records still use them. Do not paste keys into chat, command arguments, Git or logs.

Both processes must use the same database, canonical origin and key ring. The shared environment file must not set the process role because the service units supply different roles. Never enable the legacy notification/email workers in shared mode. The business worker handles in-app notices, configured web/native push, configured account mail, supplier order verification and Stripe billing events; it also schedules billing, consented monthly supplier research and optional recommendations.

Google remains buyer-only. Configure Google, verified SMTP and account-email permission in the private admin configuration. Stripe credentials remain private server configuration; the admin can select and enable only a provider already registered by that configuration. Collection, live mode and provider accounts are separate gates. By default, no live charges or notifications are sent.

## Migration sequence for the current Ubuntu deployment

The current authoritative service still runs `scripts/dev-server.mjs`. The December 7 backup and the existing PostgreSQL imports are staging artifacts. Do not overwrite the backup or assume that staging has later SQLite changes.

1. Inventory the latest authoritative data and current service identity/environment. Check the tracked Git revision and preserve any server-only files. Confirm the PostgreSQL schema and take a PostgreSQL staging backup as well.
2. Freeze legacy writes and take a new verified SQLite/JSON backup. Keep the service stopped through final import and routing change. Include a maintenance response so new registrations cannot enter the old store.
3. Use a fresh PostgreSQL cutover database, preserving the earlier staging database. Apply schema, import authentication and the supported supplier dataset from the same fresh frozen backup, then verify counts. The initial supplier importer intentionally refuses unsupported populated financial/configuration records: if those now exist, stop and implement their checked migration before continuing. Do not discard them or silently start empty stores.
4. Configure the shared key ring, canonical origin and web/worker environment. Provision a private shared administrator with `scripts/shared-admin-account.mjs`; it accepts the shared key-ring variable as a fallback and requires interactive password entry. Enroll the authenticator on first login.
5. Start the shared web and business-worker services privately. Test readiness, supplier login, password recovery, website ownership/isolation, search, media, quotation, enquiry/reply, approval/pause, verified order/refund and commission reconciliation. Keep live collection disabled during acceptance. Exercise worker loss and restart.
6. Switch Nginx only after acceptance passes. Monitor readiness, queue backlog and dead letters, database connections, provider failures, origin errors and latency. Retain the old service configuration and backups.

Rollback to the frozen SQLite backup is only safe before new shared-runtime writes. After buyers or suppliers write to PostgreSQL, preserve those changes and reconcile or fix forward; restarting the old database blindly loses new records. These instructions are a review checklist, not a command to change the running server.

## External acceptance and operating requirements

- Shared incoming email and support replies are now implemented through the existing signed relay contract, encrypted mail records, private reply tokens, delivery/bounce/complaint events and a durable SMTP attempt journal. Enable `AGENTIBE_INBOUND_MAIL_ENABLED=true` only after configuring a trusted relay and signing secret in admin. The relay must normalize provider data to the Agentibe contract and set `senderAuthenticated` only after verifying sender authentication; an email From header is insufficient. SMTP alone cannot receive email. Plain text only; attachments are rejected. Unauthenticated or unmatched messages remain in triage and cannot access private accounts. Supplier activity email requires the saved opt-in and is cancelled when that preference is disabled before delivery. Explicit retries of uncertain email require provider-outcome review and may duplicate delivery.
- Shared monthly advice and competitor research now use durable jobs with account consent, quotas, shared concurrency, caching and failure status. They reuse the existing OpenAI integration and the one configured credential. Competitor facts still require validated public-source evidence; published prices are snapshots rather than quotations. No live OpenAI requests were made by these tests.
- Admin connection, order, receipt, invoice and review tables have independent keyset pagination. Email, billing statement and attribution pages also expose bounded cursor navigation. A company-email lookup selects suppliers outside the initial directory page. Filter boxes on operational tables apply to the displayed page.
- Real Shopify/WooCommerce/service orders, live Stripe merchant eligibility/configuration, SMTP delivery, actual device notifications, visual admin acceptance and Ubuntu systemd/Nginx cutover have not been validated by these simulated tests.
- Full target-scale load, sustained queue-backlog and failover testing remains a release gate. No implementation or test here guarantees zero failure or automatic supplier payment in every circumstance.

## Sources checked

Stripe requires raw-body signature verification and recommends handling notifications asynchronously: https://docs.stripe.com/webhooks . Its idempotency documentation explains that API-v1 keys may be pruned after 24 hours: https://docs.stripe.com/api/idempotent_requests . This is why durable local submission receipts and reconciliation remain necessary rather than blindly retrying an old charge request.

## Local synthetic measurements

These exclude external suppliers, AI and production networking. They do not certify one million concurrent buyer requests.

- PostgreSQL routing: 1,000,000 synthetic supplier/connection/routing records, 200 queries, 100 matching candidates; p50 1.64 ms, p95 2.56 ms, p99 3.27 ms. The actual registry candidate-selection function and its routing index were used. Seed time was about 47 seconds. The isolated schema was removed after the benchmark.
- PostgreSQL document/queue component test: 5,000 writes at concurrency 32; p95 30.9 ms, p99 40.2 ms. Four worker processes completed 1,000 jobs with 1,000 unique effects in about 3.56 seconds.

Reproduce routing only with `AGENTIBE_SHARED_ROUTING_BENCHMARK=1`, an isolated loopback `AGENTIBE_TEST_PG_URL` on a high port, and `node scripts/benchmark-shared-routing.mjs 1000000`. The script refuses a production/nonlocal URL, creates a unique schema and removes only its own schema after checking ownership.

## Verification for this revision

- Existing application suite: 636 tests passed.
- Complete final PostgreSQL suite: 211 tests passed in 41 isolated schemas, including the month-boundary regression.
- Controlled database failover drill: standby caught up; old primary fenced; committed record preserved; leased job recovered; stale lease rejected; replay deduplicated; promoted primary writable. Observed transition time was about 633 ms in the local controlled component drill. This does not configure automatic production HA.
- Final focused checks cover active email templates, actual approval state, private support mail, configuration permissions, reporting periods and web/worker readiness.
- No live OpenAI requests, supplier messages, SMTP deliveries, payment charges or Ubuntu service changes were performed. Provider effects were simulated.

Node can still print an experimental SQLite-module warning because reusable legacy validation modules are imported. The shared launcher does not open a legacy database or fall back to one. Check the configured service command and `/health/ready` storage field to verify the active runtime.

## Admin workspace refinement (8 December 2026)

Navigation now groups workspace records, customer care, revenue and platform settings, with decorative SVG icons, visible text labels, current-page indication and a scrollable collapsible mobile menu. Buyer Google sign-in, application health and Agentibe social links have direct menu entries. Admin authentication remains private password plus authenticator; buyer Google OAuth never grants administrator access.

The existing Google client ID, encrypted client secret, enable switch and callback form remain under Buyer Google sign-in. Configuration changes keep owner-only writes, recent MFA, optimistic revisions and audit records. Enabling a saved client is not proof that a buyer has completed OAuth.

Application health renders authenticated `/api/admin/readiness` checks for PostgreSQL/schema, worker heartbeat, dead-letter jobs, SMTP permission, supplier commission-provider configuration, buyer Google settings, OpenAI environment-credential presence and outstanding release acceptance. Checks do not contact OpenAI, suppliers or payment providers. The displayed response time measures this health request only. A missing credential and an invalid credential cannot be distinguished without an explicit external acceptance test. This view is not host CPU/memory monitoring or an automatic production certification.

Social media settings store optional official Agentibe Facebook, Instagram, LinkedIn, YouTube, X, TikTok, Threads and WhatsApp URLs. Only HTTPS URLs on approved platform domains are accepted; credentials and nonstandard ports are rejected. Public `/api/public/social-links` returns only revalidated profile IDs, labels and URLs. The homepage footer hides empty profiles and renders links without social widgets or tracking scripts. These links do not connect supplier social accounts or implement automated posting. Settings use the existing PostgreSQL configuration documents; schema version remains 3.

Deploy the reviewed revision as a new immutable release. The active shared services currently point to a pinned release directory: pulling `/opt/agentibe` or restarting the legacy `agentibe` service does not update them. Preserve `/etc/agentibe/shared.env`, its keyring, the cutover database and the old release. Update both shared service release paths together, restart shared web/worker and verify `/health/ready` before acceptance. Do not rerun SQLite import or migration scripts for this UI release.
