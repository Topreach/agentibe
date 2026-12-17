# Independent improvement proposals — external architecture review

Prepared: 17 December 2026 · Status: **proposals only — no implementation, no code changed, no gate weakened**

## Purpose and method

An independent review of the workspace recorded candidate improvements. Each item is
classified so a future reader does not mistake a proposal for an adopted decision,
a verified defect, or a completed change. Nothing here authorises implementation.
Items deliberately conflict with nothing already decided in ADR 0001, the Stage A
baseline, the no-code connection research (D-NC01–D-NC04), the driver architecture
review, or the PostgreSQL release register.

Evidence classes used below, matching the existing register convention:

- **V**: verified in current source/configuration (file or check cited).
- **P**: proposal requiring an explicit decision before any implementation.
- **U**: unverified — needs observation before any claim is made.

## Items checked and found already decided

These common suggestions were reviewed against existing documentation and are
**not** proposed, because the project already made the contrary decision on
record. Recording them here prevents them being re-raised as mistakes later.

| Common suggestion | Existing decision |
|---|---|
| Convert mixed currencies for ranking | Rejected: "do not mix currencies without a sourced conversion"; comparison buckets stay per-currency |
| Retire the SQLite runtime now | Rejected: `dev-server.mjs` is the authoritative production service; the PostgreSQL cutover follows its documented six-step gate sequence, not a schedule |
| Limit adapters to WooCommerce/Shopify | Already decided (D-NC01): platform authorisation/installation is the primary route; framework templates are the developer-assisted fallback |
| Seed supply with affiliate feeds | Rejected in the driver review: feeds are a distinct connection type with different freshness and access rights; they cannot be presented as supplier searches |
| Prune business data for storage | Already decided in `shared/retention.mjs`: only disposable authentication state is pruned; ledgers, journals and dedup records are never pruned (see P-03 for the related open question) |

## P-01 — Hosted CI coverage for the shared PostgreSQL runtime

- **Verified (V):** `.github/workflows/` contains five workflows
  (`android-release`, `application-regression`, `connector-contracts`,
  `connector-portability`, `mobile`). None declares a PostgreSQL service, sets a
  `PG` connection variable, or invokes `test:shared`. The shared-runtime suite is
  exercised locally before each revision (211 tests / 41 isolated schemas recorded
  8 December 2026) and is the only verification for the production-bound runtime.
- **Proposal (P):** add one workflow (or extend `application-regression.yml`)
  with a `postgres:16` service container on a high test port, and run
  `npm run test:shared` with an isolated test URL. No schema, runtime or gate
  change.
- **Non-goals:** does not replace local pre-release suites; does not certify the
  cutover; does not add a deployment step.
- **Verification before adoption:** one observed green remote run; confirm the
  suite creates and drops only its own schemas, matching the benchmark script's
  isolation discipline.
- **Residual risk if declined:** a regression reachable only in the Postgres
  path could land between local suite runs.

## P-02 — Attribution capture inside the installable WordPress connector

- **Verified (V):** `supplier-connectors/wordpress` serves read-only catalogue,
  policy and knowledge routes; no source there references `agentibe_ref`,
  referral capture or order reporting. `supplier-site-checkout-and-commission.md`
  requires a merchant-side reporting hook (HMAC-signed `sale.paid`/`sale.refunded`
  plus immutable order metadata), and the merchant-integration README states the
  helpers are "not an automatically installed native Shopify/WooCommerce webhook
  app." Today the step between "read-only pilot connected" and "commission
  earning" requires a developer at every supplier.
- **Proposal (P):** an optional, separately enabled module in the existing
  WordPress plugin that (a) captures `agentibe_ref` on landing into a host-only
  cookie, (b) stores it in WooCommerce order metadata via the standard order
  hooks, and (c) sends signed reports through the existing reporting-integration
  protocol using its own provisioned secret. WooCommerce already fires the needed
  server-side order events, so no merchant code is required.
- **Non-goals:** no automatic enablement — the module stays off until the
  operator provisions a reporting integration and the supplier accepts commercial
  terms; read-only pilots unchanged; no claim for non-Woo orders, mixed baskets,
  deposits or milestones (existing review rules still apply); browser-pixel-only
  capture remains non-authoritative.
- **Verification before adoption:** Stage B sandbox sequence from the
  two-supplier pilot pack on an owned staging store — attributed order, refund
  reversal, duplicate event, expired window, revocation. Then the standard
  conformance and inventory-hash refresh.
- **Why it is ranked first:** it converts the highest-friction documented step
  into an administrator action on the lowest-friction platform, directly along
  the D-NC01 preference order the project already chose.

## P-03 — Decision record: classification of search-offer snapshots

- **Verified (V):** `SharedRetention` prunes only disposable authentication state
  and documents "business records… are never pruned." Search-offer snapshots
  carry offer evidence (source URLs, `retrievedAt`, offer tokens). Under the
  million-supplier target these grow without bound.
- **Open question (U):** are per-search offer snapshots **evidence** (retain;
  then plan table growth/partitioning) or **cache** (expire after a declared
  window once the attribution-relevant fields are captured in the purchase
  record)? The purchase path already freezes its own evidence, which suggests
  part of the snapshot is cache — but that is a data-ownership decision, not a
  defect.
- **Proposal (P):** record the decision in the decisions register before any
  pruning target is added; keep ledgers, orders and journals permanently
  untouchable either way.

## P-04 — Workspace hygiene: nested duplicate project copy

- **Verified (V):** a nested `Agentify-VSCode/` directory exists inside the
  working workspace containing its own `backend`, `docs`, `design-source` and a
  workspace file. It is not the Git root; edits made inside it are invisible to
  version control.
- **Proposal (P):** confirm it holds no referenced backup or in-flight work,
  then remove or relocate it outside the active tree. Environment action only;
  no application code is involved.
- **Residual risk if declined:** an edit applied to the wrong copy is silently
  lost — a repeat of the failure mode this document exists to prevent.

## P-05 — Metadata-only extraction telemetry

- **Verified (V):** the buyer-brief contract rejects fields without exact
  buyer-text evidence; rejection counts and reasons are not recorded anywhere
  visible.
- **Proposal (P):** count contract outcomes only — brief accepted, field
  rejected (field name + rule), image observation rejected, rate-limited.
  **Never** store buyer prose, quotes, images or identifiers; a counter row per
  outcome category. This measures how often the evidence contract is doing its
  job, which the accuracy scorecard in the pilot pack already asks for.
- **Non-goals:** no prompt tuning, no retained buyer content, no new external
  service, no per-buyer profiling.
- **Verification before adoption:** confirm the counters cannot be joined back
  to an identifiable buyer; add to the existing retention allowlist by design.

## P-06 — Open question: AI continuity posture

- **Verified (V):** shared AI features reuse "the one configured credential"
  (documented in the PostgreSQL release register); the deployed server check on
  4 December returned "OpenAI credentials are not configured," meaning every
  AI-assisted path was unavailable until configured.
- **Open question (U):** is a degraded mode wanted — e.g., when the AI
  credential is absent, fall back to the existing structured brief form and
  still allow supplier search — or is hard-fail the intended posture? Both are
  defensible; the docs do not record a decision. Recording the choice prevents a
  future "fix" that adds a fallback the design intentionally rejected.
- No implementation is proposed here.

## Items intentionally not proposed

- **Framework/migration of `public/` to a component library:** the zero-build,
  deploy-as-source model is load-bearing for the current single-writer release
  process; rewriting would invalidate tested surface for aesthetic gain.
- **Merging Capacitor and Expo paths:** they serve different constraints —
  Capacitor is the product build; the Expo projects are the Windows-host iPhone
  preview route. Removing either loses a capability.
- **Loosening the 12-connection/2-per-company fan-out bounds:** these are
  measured, indexed-routing decisions protecting supplier APIs and buyer
  latency, not arbitrary limits.
- **Supplier self-reported "mark as paid":** rejected by design — the
  double-verification (signed report plus independent order source) is the
  commission model's integrity core.

## Decision and revision record

Each proposal needs an explicit owner decision (adopt / defer / reject with
reason) recorded here before implementation, matching the A01–A05 and DRIFT
register conventions.

| ID | Decision | Reason | Date |
|---|---|---|---|
| P-01 | Adopted (implemented) | `.github/workflows/shared-runtime.yml` provisions a Postgres service and runs `npm run test:shared`; the loopback/port/privilege gates in `backend/integration/run-shared.mjs` were left unchanged. Remote execution is not observable from the development machine — recorded as defined, pending first hosted run | 2026-12-17 |
| P-02 | Adopted (implemented) | `attribution.php` added to the plugin (v0.3.0): `__Host-agentibe_ref` capture inside the accepted window only, `woocommerce_checkout_order_created` metadata attach with conflict preservation, signed `referral.captured`/`sale.paid`/`sale.refunded` events via `Lifecycle::http` (HMAC over `timestamp.body`, ≤64 KB, 3 bounded inline attempts, ≤50-entry queue, 8-attempt backoff, permanent-failure state). `order.fulfilled` is deliberately not emitted — WooCommerce 'completed' is a claim, not verified evidence. Admin consent plus provisioned ID/secret required; the secret is never re-rendered. The PHP harness gained fixture doubles covering capture, conflict, signed transport, retry and contract-field limits; PHP executes in CI (PHP 8.4) per the documented local-skip model — not recorded as a local pass | 2026-12-17 |
| P-03 | Adopted (recorded) | Owner decision: search-offer snapshots are **evidence** and are retained. Table growth is an operations/planning item (partitioning when volume demands), not a pruning target. Ledgers, orders and journals remain permanently untouchable; no code change required or made | 2026-12-17 |
| P-04 | Adopted (implemented) | Nested copy verified to hold nothing unique (no `.git`, empty `work/`, stale 2026-11-09 snapshot, no deliverables, nothing referencing it); relocated to `C:\Users\DELL\archived-2026-12-17-nested-Agentify-VSCode` outside the active tree. Reversible | 2026-12-17 |
| P-05 | Adopted (implemented) | `backend/src/ai-telemetry.mjs` + `backend/src/shared/ai-telemetry.mjs`: bounded category counts only (`ai_unavailable`, `storage_unavailable`, `contract_rejected`, `refusal`, `success`); no buyer text, no free-form keys. Wired at the real call sites in `scripts/dev-server.mjs` (conversation + offer-answer, scoped per path) and `SharedBuyerAssistant`; shared store uses `SharedPostgres.put` JSONB upsert — no schema change. Unit and shared integration tests added; full regression 648 pass / 0 fail / 4 pre-existing PHP skips | 2026-12-17 |
| P-06 | Adopted (implemented) | Owner decision: **disclosed degraded mode**. All four buyer AI surfaces now return `aiUnavailable:true` with 503 when the outcome classifies as `ai_unavailable` (credential absent or AI transport failure) — typed, never string-matched. `api()` propagates the flag; `app.js` and `buyer-chat.js` then disclose the outage and open the existing manual brief form (`state.manual` path — full review/consent flow unchanged, nothing re-sent to AI). Shared runtime asserts the flag in `shared-ai-telemetry.test.mjs`. Refusals and contract rejections are deliberately **not** flagged — the AI responded; they are not outages | 2026-12-17 |

Revision 2.7 (17 December 2026): launch-gap implementation — **geographic
radius search, operations monitoring, a gated production-release flag, a
hosted failover drill, and a full buyer-loop rehearsal test**. Three real
defects surfaced by the rehearsal are fixed and recorded below.

- *Geo*: `validateRequest` accepts `searchLat`/`searchLng` (paired, nullable)
  and `searchRadiusKm` (1–500). `localMatch` = area-label equality OR
  haversine ≤ min(buyer radius, supplier `serviceRadiusKm`); `originGroup`
  uses coordinates when present and falls back to the label. Offers carry
  `distanceKm`. Driver metadata exposes `supplierLat`/`supplierLng`/
  `serviceRadiusKm` (connections + snapshot/BigCommerce paths); both routing
  layers gained indexed lat/lng columns (`supplier_routing` trigger + ALTER
  migration; Postgres `agentibe_supplier_connections` equivalents) with a
  bounding-box prefilter before exact haversine in `engine.retrieve`; global
  ordering is bucket (local→domestic→foreign) then distance. Buyer UI gains
  a "use my location" button + radius field; supplier setup gains optional
  coordinates + service radius. `geo-search.test.mjs` (7).
- *Monitoring*: `monitoring.mjs` — pure `evaluateAlerts` rule table
  (worker heartbeat, dead letters, backlog age, connection health, feed
  staleness, notify backlog, AI error rate, commission enforcement,
  invoices) plus `prometheusText` gauge renderer. Dev collector in
  `AdminOperations.monitoring`; shared collector in
  `SharedAdminOperations.monitoring` over real `agentibe_*` columns.
  `GET /api/admin/monitoring` on both runtimes, `?format=prometheus` emits
  `text/plain; version=0.0.4`; permission-mapped to `configuration` (read)
  on dev and via `support.operator(token,'configuration')` on shared.
  `monitoring.test.mjs` (4).
- *Production gate*: `productionReleaseApproved` is no longer hardcoded
  false — `AGENTIBE_PRODUCTION_RELEASE=approved` flips the readiness report
  and `/health/ready` flag on the shared runtime; default remains false.
- *Failover*: `shared-runtime.yml` gained a `failover` job — standalone
  PostgreSQL 16 binaries on ubuntu-latest run
  `npm run test:failover:shared` (primary→standby base-backup, promote,
  lease/idempotency assertions). Multi-node safety primitives already
  existed (`pg_advisory_xact_lock`, capacity leases, event dedup).
- *Rehearsal*: `end-to-end-rehearsal.test.mjs` drives the real HTTP surface
  (`createPreviewServer`): search → enquiry → handoff →
  `/api/buyer-orders` confirmations → `confirm_purchase` → commission
  accrual → `sale.paid` supersede → `order.fulfilled` → buyer review.
  It exposed three defects:
  1. `CommerceRuntime.buyerReferrals` bound only `owner` to a two-
     placeholder query (`expires>=?` got NULL) — confirmations were always
     empty; fixed by binding `this.clock()`.
  2. `SupplierAccounts.findOrder` could match a superseded/voided order
     sharing `supplierOrderId`/`referralId` with the live record, failing
     `order.fulfilled` as ambiguous; terminal statuses are now excluded.
  3. A fresh buyer report flowed into `outstanding`, so `uncollected_
     commission`/credit-limit reasons dropped the supplier **immediately**
     — voiding the 21-day reconciliation grace and enabling a one-report
     search-removal DoS. Dev policy now excludes `disputed` and in-window
     `buyer_reported` orders from `outstanding` (past-window reports count
     as established debt); shared `withPolicy` subtracts the same unverified
     set from the pre-aggregated `agentibe_account_totals` synthesis.
     `commission-enforcement.test.mjs` expectations updated to assert the
     deferred-debt semantics (in-window `[]`, past-window counted,
     disputed `[]`).

Revision 2.6 (17 December 2026): owner-directed feature — **commission
enforcement through buyer-confirmed purchases**, under the same convention.
Acceptance stays at connection setup (registration alone is useless without a
connection); the gap closed here is *unreported* sales.

- *Buyer confirmation* (`accounts.reportBuyerPurchase`): a signed-in buyer
  confirms a purchase on their own referral (handoff). The stored agreement
  snapshot + fingerprint price the line exactly as `sale.paid` does; the order
  is recorded `status:'buyer_reported'`, `reportedBy:'buyer'`, commission
  accrued to the ledger with a 21-day `reconcileBy`. Buyer attestation is the
  evidence; it is not a verified payment.
- *Enforcement*: `commissionPolicy.enforcement` reports buyer-reported,
  disputed and unreconciled counts; past `reconcileBy` the reason
  `buyer_reported_sales_unreconciled` flips `ready:false` → `connectionAccess`
  denied → the supplier leaves every search until they record the real sale,
  dispute it, or an admin resolves it. Disputed orders stay in `outstanding`
  (the debt persists under review; only the pause trigger lifts).
- *No double-charge*: `recordPaidSale` supersedes a matching buyer report by
  `referralId` — commission zeroed (`originalCommissionMinor` kept), accrual
  reversal ledger entry written, `agentibe_account_totals` deltas stay
  consistent on the shared side.
- *Dispute/resolve*: supplier `reported_sale_dispute` (both dashboards) →
  `disputed` + admin case; admin `reported_sale_resolve` → `void`
  (commission reversed) or `reinstate` (fresh grace window).
- *Shared runtime*: `unit()` gains a `referralId` order-load option
  (`data->>'referralId'`); `withPolicy` loads ≤100 open buyer reports into
  `domain.data.reportedOrders` (kept out of `data.orders` to avoid
  double-counting `__balance__` rows); delegates wired; shared commerce adds
  `buyerReferrals`/`confirmBuyerPurchase` on `agentibe_shared_referrals` with
  `SharedNotifications` + `supplier_notify` enqueue (`sale.buyer_reported`).
- *Buyer surface*: `/api/buyer-orders` GET returns `confirmations`
  (unreported referrals); POST `confirm_purchase` records the attestation.
  `buyer-orders.js` renders the prompt with amount + optional order ref.
- Tests: `commission-enforcement.test.mjs` (5) — accrual + enforcement
  counts, grace → `ready:false`, dispute clearing, supersede without double
  commission, idempotent replay / foreign-buyer / already-recorded
  rejections, void + reinstate resolution. Regression 675 pass / 0 fail /
  4 PHP skips; inventory 144 files green.
- Known limit recorded honestly: a buyer who never opens the orders page
  cannot confirm; referrals expire in 30 days. Enforcement therefore raises
  the floor on unreported sales — it does not guarantee detection.

Revision 2.5 (17 December 2026): owner-directed feature — **the connection as
the supplier's own website assistant**, under the same convention (no live
supplier contact, credential, deployment or store action performed).

- *Service* (`backend/src/website-chat.mjs`): `SiteChatService` resolves an
  enabled connection by id, assembles bounded supplier-provided facts
  (business identity, pushed `knowledge.set` claims inside the 7-day evidence
  window, up to 15 catalog offers via the same driver `search`), then makes a
  single OpenAI structured call that may only compose a reply over supplied
  fact ids — never free-text facts. Output is validated: reply string,
  `grounded` boolean, ≤8 fact ids each verified against the assembled set;
  sources returned are the source URLs of selected facts only (≤4). Refusal
  → fixed honest fallback; empty fact set → honest fallback without an AI
  call (no empty schema enum). Unconfirmed answers are marked `grounded:false`
  and prices/availability are always qualified as needing confirmation.
- *HTTP* (`SiteChatHttp`): `POST /api/site-chat/<id>` — id regex-gated,
  opt-in `config.siteChat===true` required (404 otherwise), CORS pinned to
  `approvedUrl(config.baseUrl).origin` (OPTIONS preflight + `Vary: Origin`;
  mismatched origins rejected 403), JSON content-type enforced, 8 KB body,
  1–500 char question, caller-supplied rate limit → 429.
- *Wiring*: `config.siteChat` is opt-in only via `connections/setup.mjs`
  (`siteChat` allowed field → `config.siteChat=true` when explicitly true).
  Dev route in `scripts/dev-server.mjs` with in-process `offerLimit` buckets
  (120/conn + 30/IP per minute); shared boundary in `shared/services.mjs`
  with `agentibe_auth_limits` transaction counters (300/conn + 60/IP per
  hour). Both resolve the live driver so feed, plugin and platform
  connections all answer.
- *Supplier surface*: `public/site-chat.js` — a self-contained embeddable
  widget (one `<script>` tag, `data-connection` id, API origin derived from
  its own `src`); dialog, aria-live log, ungrounded styling, source links,
  standing "supplier-provided / confirm before purchase" notice, textContent-
  only rendering (no HTML injection). Wizard gains an opt-in checkbox on all
  known platforms plus a copyable embed snippet once a connection id exists;
  resave triggers on checkbox change.
- Tests: `website-chat.test.mjs` (5) — grounded reply + source mapping, opt-in
  enforcement, empty-fact fallback without AI call, invented-id/refusal/
  malformed-output rejection, CORS pin + preflight + 403/405/415/429/400 and
  path-pass-through. Regression 670 pass / 0 fail / 4 PHP skips; inventory
  144 files green. `website-chat.mjs` and `site-chat.js` are deliberately
  **not** connector-contract inventory sources; the new test is.

Revision 2.4 (17 December 2026): owner-directed features — **global search
scope** and **wider answer grounding**, same convention (no live supplier
contact, credential, deployment or store action).

- *Global scope* (`request.scope='global'`): buyer studio gains a "Local +
  worldwide" sourcing option. Engine eligibility accepts every authorized
  connection of the category, ordered local (same country + normalized area)
  → domestic (same country) → foreign, capped at the existing 12-connection
  budget with disclosed truncation ("N further connected suppliers were not
  contacted"). `inSupplierScope`/`comparison` keep all origins; each offer is
  stamped `originGroup` (local/domestic/foreign) which survives presentation.
  Both routing indexes shortlist by proximity inside the SQL bound (dev
  `supplier_routing` CASE ordering; shared `agentibe_supplier_routing` with
  nullable country). The AI brief/conversation schemas accept `global` only on
  explicit buyer intent. Validation: buyerCountry required; searchArea
  optional (enables the local bucket when supplied).
- *Wider answer grounding*: `questionContext` now attaches `peerOffers` — up
  to 10 condensed offers from the buyer's own live result list (same category,
  selected offer excluded) — rendered as `alternative offer N` evidence facts
  so comparison questions ("which is cheapest", "who stocks it") answer from
  grounded evidence, not generated text. The evidence selector instruction
  documents them. When supplier evidence cannot confirm an answer the reply
  now points at the enquiry path and general chat — no fabricated prose.
- Tests: `global-scope.test.mjs` (6) — mixed-origin search order, truncation
  disclosure, scope exclusivity preserved, comparison retention, peer-evidence
  facts, `questionContext` peer attachment. Regression 665 pass / 0 fail /
  4 PHP skips; inventory 144 files green.

Revision 2.3 (17 December 2026): Tier 1 follow-through on the push-feed feature
— **zero-code platform pairing, outbound supplier notifications and a raised
feed bound**, under the same convention (no live supplier contact, credential,
deployment or store action performed).

- *Phase 3 — platform feed adapters* (`backend/src/connections/feed-adapters.mjs`):
  `config.feedAdapter` ∈ `universal` (default, unchanged HMAC `X-Agentibe-*`
  contract), `woocommerce`, `shopify`. Platform adapters verify the platform's
  own base64 HMAC-SHA256 webhook signature and map product payloads to
  universal catalog events (`product.created/updated/restored` →
  `catalog.upsert`, `product.deleted` → `catalog.remove`, non-publish status →
  remove; Shopify variants expand to per-variant offers, `products/delete`
  removes by `offer_prefix`). `feedCurrency` (ISO-4217) is required for
  platform adapters since platform webhooks do not declare currency. Wizard
  gained the feed-format select, currency field, per-platform no-code
  instructions and the notification-endpoint field.
- *Phase 2 — outbound notifications* (`backend/src/supplier-notify.mjs`):
  `config.notifyUrl` (approved same-website HTTPS, no query) receives signed
  JSON events (`enquiry.created`, `referral.captured`, `sale.paid`,
  `sale.refunded`, `order.fulfilled`) with the same `X-Agentibe-Timestamp`/
  `X-Agentibe-Signature` envelope and the same stored credential that signs
  inbound pushes. Identifiers only — no buyer personal data. Delivery is
  best-effort on top of the dashboard: dev runtime queues failures into
  `notify_outbox` (dedup by event, ≤200/connection, ≤5 attempts, drained on
  supplier dashboard reads); shared runtime enqueues `supplier_notify` jobs on
  `agentibe_shared_jobs` handled by the business worker. Emission is wired at
  `applyBuyerEnquiryAction`, `MerchantAttribution.receive`, `SharedEnquiries`
  and `SharedMerchant.receive`.
- *Feed bound*: `maxOffers` raised 500→2000. The 128 KB event body bound means
  large catalogs push via batched `catalog.upsert` (≤200 offers/event) rather
  than one `catalog.replace`; the accumulated count enforces the cap (422).

Tests: `feed-adapters.test.mjs` (5) — Woo/Shopify signature verification,
topic mapping, variant expansion, prefix removal, bound accumulation/rejection,
notifier signing/skip/size bound, outbox queue + bounded retry. Regression 659
pass / 0 fail / 4 PHP skips; inventory 144 files green.

Revision 2.2 (17 December 2026): owner-directed feature — **push-feed supplier
connection** (webhook catalog). Suppliers can connect without hosting a live
search API: the website POSTs signed catalog events to
`POST /api/supplier-webhook/<connection-id>` (HMAC-SHA256 over `timestamp.body`
with `X-Agentibe-Timestamp`/`X-Agentibe-Signature` — the P-02 envelope) and
buyers search the stored snapshot. Events: `ping`, `catalog.upsert` (≤200),
`catalog.replace` (≤500), `catalog.remove`, `knowledge.set`; 128 KB body bound,
±300 s timestamp window, 48 h event-id idempotency (duplicate vs conflict on
payload hash). Every offer is validated against the universal 2.0-draft
contract at ingest and **must** declare `source_type:'feed_snapshot'` — a feed
can never claim to be a live read. Snapshots expire 7 days after last push.
New driver type `webhook-catalog` (snapshot driver) is produced by the shared
`makeDriver` factory, so both runtimes route it through the existing
search/knowledge/test paths unchanged; `health` reports `no_data` until the
first publish. New tables: `supplier_catalog`/`supplier_knowledge`/
`supplier_webhook_events` (SQLite) and `agentibe_supplier_catalog`/
`agentibe_supplier_knowledge`/`agentibe_supplier_webhook_events` (Postgres
COMMERCE_SCHEMA — additive `CREATE TABLE IF NOT EXISTS`, `verify-schema`
compatible). Pre-activation pushes resolve the connection from the prepared
draft (`SharedOnboarding.findPreparedConnection` JSONB lookup; dev scans
supplier drafts) so the feed→test→activation ordering has no deadlock.
Platform id `push_feed` added to both draft validators, both declaration
gates and the connection wizard (method card, step-1 option, webhook address +
event documentation in step 2, ≥32-char signing credential, `no_data` test
message). Regression 654 pass / 0 fail / 4 PHP skips; inventory 144 files
green. Remaining phases recorded for later sessions: (2) outbound event
webhooks to suppliers (`enquiry.created`, `sale.attributed`), (3) WooCommerce/
Shopify native webhook pairing without the plugin.

Revision 2.1 (17 December 2026): P-03 and P-06 resolved by owner decision.
P-03: snapshots classified as evidence — retained; partitioning is a future
operations decision, not a pruning trigger. P-06: disclosed degraded mode
implemented as described above; the degraded path reuses the existing manual
brief flow so no second UX was invented. Deployed commit 168d9aa predates this
revision — the degraded mode rides the next deploy.

Revision 2.0 (17 December 2026): P-01, P-02, P-04 and P-05 implemented after the
owner's approval, under the same convention as Revision 1.0 — no supplier
record, credential, agreement, gate or runtime setting outside the items above
was modified, and no live AI request, supplier contact, payment, deployment or
store action was performed. The connector source inventory was refreshed via
`contracts:inventory` after the plugin changes: `attribution.php` was added to
the approved allowlist and all 144 inventoried files verified against canonical
UTF-8/LF hashes. The new telemetry modules are intentionally **not**
inventoried — they are not connector contract sources; the scope decision is
recorded here so it is not later misread as an omission. Pending: first hosted
run of the new shared-runtime workflow, CI PHP execution of the extended
WordPress harness, and the P-03/P-06 decision records.

Revision 1.0 (17 December 2026): proposals recorded from an independent
read-only review of source and documentation. No supplier record, credential,
agreement, gate, test or runtime setting was modified. No live AI request,
supplier contact, payment, deployment or store action was performed.
