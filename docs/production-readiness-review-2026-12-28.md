# Production readiness review

Latest decision: see the [final application launch review](final-launch-review-2026-12-29.md) for current local results, remaining launch gates and the safe Ubuntu evidence refresh. Findings below describe the initial review.

Date: 28 December 2026. Source revision: `14a969a`. Reviewed from the Windows workspace using Node 24.14.1.

Follow-up: the [29 December implementation register](launch-implementation-2026-12-29.md) records subsequent fixes and final local checks. The [shared backup operations guide](shared-backup-operations.md) records the Ubuntu deployment and successful manual restore evidence later supplied by the user. The original findings below describe the initial review state.

## Decision

The repository has substantial application functionality and automated coverage. It is a candidate for staging acceptance and a controlled pilot. This review does not clear it for unrestricted production or live commission collection: a release check fails, database recovery coverage is incomplete in the supplied automation, and current deployment/provider acceptance evidence is missing.

This was a source, configuration and local-test review. No running production server, hosted CI results, private account configuration, real supplier, payment provider or browser journey was inspected. No deployment, supplier contact, email, AI call or payment was performed. Application code and runtime settings were not changed.

## Where the application stands

| Area | Observed implementation | Remaining production evidence |
|---|---|---|
| Buyer experience | Demand extraction, manual brief fallback, search/comparison, offer questions, favourites, enquiries and purchase/review flows | Real supplier accuracy, full browser journey, AI quality/cost/latency and failure behaviour |
| Supplier experience | Registration, website-scoped connections, catalogue/search adapters, enquiries, quotations and supplier dashboard | Consenting merchants completing onboarding without developer intervention; real catalogue and order/refund checks |
| Finance | Attribution, independent order confirmation, commission ledger, provider journal and reconciliation paths | Provider sandbox lifecycle, supplier mandate/eligibility, settlement and operator handling of uncertain outcomes |
| Identity/security | Role isolation, production admin MFA, encrypted credentials, recovery/session controls and transport restrictions | Deployed HTTPS/proxy/cookie behaviour, actual secret permissions and independent security review |
| Runtime | Legacy SQLite/local-file server plus explicit PostgreSQL web and business-worker processes | Authoritative deployed runtime/revision, matching schema/key ring, service recovery and data integrity |
| Operations | Health/readiness routes, metrics, alert rules, CI definitions and legacy backup tooling | Actual alert delivery, PostgreSQL restore drill, hosted CI success and target-load acceptance |
| Distribution | Website, extensions, mobile product builds and separate Expo preview projects | Platform/device/store acceptance for whichever channels are included at launch |

## Checks executed

| Check | Observed result |
|---|---|
| `npm run test:all` | 691 tests: 687 passed, 0 failed, 4 skipped; approximately 56.6 seconds |
| `npm run test:contracts` | 20 tests: 18 passed, 0 failed, 2 skipped |
| `npm run contracts:inventory` | FAILED: 21 approved source files differ from recorded hashes |
| `node scripts/production-preflight.mjs` | Failed `production_mode` and `public_origin` in this development shell; other emitted checks passed. This is not evidence of production misconfiguration |
| PostgreSQL integration suite | Not run: no `AGENTIBE_TEST_PG_URL` configured and no PostgreSQL/Docker executables discovered on PATH |
| PHP/WordPress execution | Skipped locally because PHP was unavailable; the contract skips overlap with the application suite |
| Dependency advisory audit | Not run in this review; workflow defines an audit, but its current hosted result was not inspected |

Local logs: `work/production-review-tests.log` and `work/production-review-contracts.log` (ignored by Git).

## Prioritised findings

### P0 — Restore the failing release baseline

`scripts/capture-connector-inventory.mjs --check` reports changes in the WordPress attribution plugin, both runtime launch paths, shared schema/services/dashboard/admin/merchant/mail modules, and several public pages/scripts. `.github/workflows/application-regression.yml` runs this check, so this revision fails that defined gate even though functional tests pass.

Review each changed file against the approved baseline, resolve unintended drift, document intentional contract/capability changes, then refresh the inventory through its documented workflow and rerun the check. Do not refresh hashes merely to turn the check green. Acceptance: zero inventory mismatches and observed successful hosted regression/contract/PHP checks for the exact release commit.

### P0 — Establish PostgreSQL recovery coverage

`scripts/production-backup.sh` stops the legacy `agentibe` service, backs up `/opt/agentibe/work` using SQLite/file tooling, and archives `/etc/agentibe`. It does not back up PostgreSQL or coordinate the shared web/worker services. The supplied timer therefore cannot establish shared-runtime database recovery. External managed backups may exist; none were verified here.

For a PostgreSQL launch, identify or implement the database backup owner, encrypted off-server storage, recovery-point and recovery-time objectives, key-ring preservation and restoration procedure. Perform a timed restore into an isolated environment and verify identities, catalogue, financial ledger, deduplication records and queued work. Control restored side effects before starting workers. Acceptance: dated successful recovery evidence and an operator runbook for the actual runtime.

### P0 — Confirm the authoritative deployment before choosing migration actions

`docs/postgresql-runtime-release.md` contains both an earlier statement that the authoritative service is `dev-server.mjs` and a later statement that shared services point to pinned release directories. The December 17 improvement register also repeats the legacy-production assertion. These historical notes cannot identify the current running service.

Read the server's active service units, executable paths, Git revision/release identifier, readiness storage field, database/schema version and worker heartbeat. Reconcile the deployment record. If PostgreSQL is already authoritative, do not rerun initial imports. If legacy storage is authoritative, use the documented frozen-write migration and verify support for all populated datasets. Acceptance: one current deployment inventory, one migration/cutover plan if required, and an explicit rollback boundary after new writes.

### P0 for enabled capabilities — Complete real integrations and business acceptance

Automated fixtures demonstrate application rules; they do not establish real supplier connectivity, delivered recovery email, valid AI credentials or working provider settlement. Existing release documents explicitly preserve these external acceptance gates.

Use isolated staging accounts to exercise signup, delivered verification/recovery, supplier ownership, known-item discovery, enquiry/reply and the complete buyer journey. For commission launch, also verify attributed order, independent confirmation, duplicate events, partial/full refunds, disputed/uncertain outcomes and reconciliation against provider records. Keep live collection disabled until finance acceptance is signed off. Optional capabilities can remain disabled and outside the published launch scope.

### P1 — Verify production operations beyond readiness

The shared `/health/ready` response checks schema and, in production, recent worker heartbeat. `AGENTIBE_PRODUCTION_RELEASE=approved` supplies a declaration; it does not execute acceptance tests. Admin readiness explicitly describes external validation as outstanding.

Prove alert delivery and ownership, worker-loss detection, restart recovery, dead-letter handling, database connection limits and host/disk monitoring. The application supplies alert evaluation and an email sweep, but delivery and independent outage detection remain unverified. Test actual Nginx/Cloudflare client-IP handling and rate-limit behaviour; the reference Nginx file alone does not configure Cloudflare trusted addresses.

### P1 — Measure the actual launch workload

The HTTP load script exercises `/`, `/supply`, `/buy` and `/api/runtime`. Shared component benchmarks exercise storage, queues and routing. These are useful narrow checks, but do not establish sustained authenticated buyer searches with AI, supplier latency, media, writes and background work competing for resources.

Define an initial concurrency and traffic target. Measure complete user journeys under that workload, including slow/unavailable suppliers, queue backlog, AI outages and worker/database interruption. Record p95/p99 latency, error rate, saturation, external spend and recovery. Use measured capacity for launch admission limits; do not infer user concurrency from synthetic supplier-record counts.

### P1 — Consolidate release instructions and runtime preflight

`backend/README.md` still describes missing capabilities now implemented elsewhere. Root package engines allow Node 22 while production preflight requires Node 24 or newer. The supplied preflight validates the legacy work-directory layout and selected packages; it does not validate shared PostgreSQL backups or full external acceptance.

Publish one current deployment/runbook entry point covering the selected runtime, supported Node version, immutable release identity, schema management, keys, backup/restore, service startup, smoke tests and rollback limits. Keep historical registers clearly labelled. Observe hosted PostgreSQL/failover/PHP jobs for the release rather than treating workflow definitions as execution evidence.

### P2 — Improve maintainability after release blockers

The legacy HTTP launcher and shared route/services modules carry broad responsibilities, with many shared modules compressed into very long lines. This increases review and change risk. Format and extract cohesive route/service units incrementally, retaining the current behaviour and security regression checks. A framework rewrite is not a prerequisite for launch.

Keep launch distribution narrow enough to validate. Complete desktop/mobile browser usability and accessibility checks first; enable native apps, push, additional connectors and stores only with their own acceptance evidence. Search evidence is intentionally retained according to the existing decision record, so plan storage growth and capacity without silently pruning business evidence.

## Suggested execution sequence

1. Engineering: review the 21 inventory differences and obtain green hosted regression, contracts, PHP and PostgreSQL results for a pinned commit.
2. Operations: record the actual running deployment and prove database/key-ring restoration; reconcile migration and rollback instructions.
3. Product, engineering and operations: run staging buyer/supplier/security/email acceptance with at least one ecommerce supplier and one service supplier if both are launch promises.
4. Finance: validate sandbox attribution/order/refund/reconciliation before enabling commercial collection.
5. Operations: execute load, outage, alert and deployment/rollback drills against the intended topology.
6. Release owner: approve a dated evidence record, restricted initial traffic and explicit enabled-feature list; expand only after observed stability.

For each gate, record an owner, commit, environment, date, command or scenario, observed result, evidence location and remaining defects. A green health endpoint, release flag or aggregate test count cannot substitute for these records.
