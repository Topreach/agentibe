# PostgreSQL supplier connection and phone notification bridges

Status: implemented and locally verified, 8 December 2026. This is not a production cutover authorization or a claim that all shared-runtime features are complete.

## Supplier connection

The shared composition handles the existing Node and WordPress connection/pairing routes and terminal login/prepare/bind/logout protocol. Installation codes last ten minutes, are single use, and are tied to one owned website, configuration and commission fingerprint. A newer code invalidates the earlier code. Existing credentials require explicit replacement approval. Terminal setup tokens last five minutes and are separate from browser sessions; account credential changes invalidate them. Credentials remain in the shared encrypted credential service. Installation alone does not publish a supplier or prove order attribution.

Website research uses the shared onboarding record and existing public-site assessment transport. It requires authority confirmation, caps requests per actor, limits concurrent research to four across nodes and one per website, renews admission leases, and rejects stale writes when the selected website changes. It preserves other website records. Research never grants business verification. Reassessment invalidates that site's prepared connection and routing so changed information must be reviewed again.

## Phone notifications

Android/iOS device tokens are encrypted with an authenticated shared key ring and bound to role, account and session. Registration is capped at twenty devices per account. Ordinary alerts require a current session and contain generic text. Queue delivery records a durable attempt before contacting the provider: an uncertain external outcome is not sent again by another worker. This favors avoiding duplicates over guaranteed delivery; in-app notifications remain available. Daily recommendations choose one destination, preferring an eligible native device before shared web push.

The shared notification worker registers native delivery only when AGENTIBE_NATIVE_PUSH_ENABLED=true. Provider configuration, real device delivery, and current application builds still require acceptance testing. No live push messages were sent in these tests.

## Verification

- Six new isolated PostgreSQL tests cover one-use pairing, superseded codes, CLI/browser separation, website ownership, token encryption/session checks, and uncertain-delivery deduplication.
- Existing shared buyer AI, website setup, web push and two-process tests passed: 27 tests in the related regression run, plus the new bridge cases.
- Existing main application suite: 636 passing tests.
- Providers and supplier responses were simulated. Tests do not establish live supplier compatibility or production capacity.

## Cutover gates recorded at the bridge revision

The order/billing/admin/bootstrap work below has since advanced. See `postgresql-runtime-release.md` for the current implemented scope and outstanding release gates.

### Original gate list

1. Shared merchant intake and authoritative supplier-order verification feeding the commission ledger, including refunds and replay protection.
2. Shared supplier commission billing/collection orchestration and provider reconciliation; buyer checkout stays on the supplier website.
3. Complete shared admin approval, finance and email operations with permission checks.
4. Explicit production shared-server bootstrap, worker/service configuration, readiness checks and failover acceptance.
5. Fresh stopped-write backup or checked delta reconciliation immediately before final import/cutover; the original December 7 backup must remain immutable.

Do not change the Ubuntu systemd ExecStart to an incomplete shared runtime. Existing SQLite/JSON remains authoritative until those gates pass. The PostgreSQL schema remains version 3; these bridges use existing shared document and queue tables and do not activate imported supplier connections.
