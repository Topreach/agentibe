# Supplier classification and buyer matching

Implemented locally on 29 December 2026. These changes have not been deployed to Ubuntu or submitted to mobile stores.

## Implemented flow

Website assessment extracts explicit, quoted claims about capabilities, quality standards, certifications, service coverage, delivery terms and languages alongside the existing business/product/service categories. Assessment version is now v9. Claims remain provisional; website wording and supplier declarations are not independent verification.

The supplier dashboard lets the website owner review and save a source-linked capability profile, country coverage, lead time and quantity limits. Sources must belong to the connected HTTPS website. Saves enforce ownership, confirmation and optimistic versions. A changed profile disables that website's publication until a fresh connection test passes. An unchanged save preserves the existing test and publication. Both PostgreSQL and legacy development workflows support this flow.

The actual buyer review form accepts destination, quality expectations, required capabilities/certifications, exact specifications, delivery requirements and budget with currency and price basis. Reviewed values reach the search request. Offer cards explain sourced matches, conflicts and questions that still require supplier confirmation. Missing fees, incompatible currencies/bases and starting prices cannot establish an affordable total. Destination is kept separate from the supplier's origin.

Candidate selection uses location and declared capabilities within the existing 100-candidate window. Equal candidates rotate deterministically between buyer sessions. Comparison retains conflicting and unknown results and groups compatible currencies, price bases and service scopes before ranking. External offer payloads cannot inject a trusted supplier profile.

Routing now preserves Unicode text and includes selected Arabic, French, Spanish and Portuguese aliases for six common goods/service groups. This is limited alias coverage, not universal language understanding. Existing category IDs and schema version 4 remain unchanged; this feature adds no database migration.

## Verification

| Check | Result |
|---|---|
| Application suite | 713 passed, 4 PHP-dependent skips, zero failures |
| Contract suite | 18 passed, 2 PHP-dependent skips |
| Web acceptance | 93 passed across desktop, 390px and 320px widths; final focused matching rerun also passed all 6 cases |
| Focused matching and preview checks | 16 passed |
| PostgreSQL integration | 256 distinct scenarios verified across the full run and targeted reruns; see qualification below |
| Native web tests | 14 unit checks passed; accessibility 15 passed with 7 intentional role skips |
| Routing benchmark | 1,000,000 synthetic suppliers; 200 queries; 100 candidates returned; p50 3.26 ms, p95 4.81 ms, p99 6.28 ms; routing index verified |

The first full PostgreSQL run passed 252 of 256 scenarios. Four telemetry test fixtures had an unawaited Promise group, shared-state assumptions and incorrect response/assertion handling. Those fixtures were corrected; all four passed their targeted rerun. Additional focused routing and profile runs passed, including ownership, stale version rejection, publication revocation and unchanged-save preservation. The disposable PostgreSQL lab was stopped after verification; the main PostgreSQL cluster was not stopped.

Benchmark scope is selective registry shortlisting in an isolated local database. It excludes supplier HTTP, AI, production networking, simultaneous buyers and enquiry throughput. It does not certify broad/global queries or market-wide ranking. Selection remains bounded to 100 candidates, 12 live connections and two connections per supplier.

Evidence logs are under ignored `work/matching-*.log`. Actual application captures include `work/matching-buyer-desktop.png`, `work/matching-buyer-phone.png` and `work/matching-supplier-phone.png`. Browser tests use API fixtures at the application boundary; PostgreSQL tests exercise the real isolated database. No real supplier, email, payment or AI provider calls were made for this verification.

## Remaining launch acceptance

Deploy and run host checks against the intended release, then test real goods and service suppliers end to end. Independently verify important certifications/capacity claims before presenting them as verified. Measure representative broad searches and concurrent production load, confirm supplier API limits and monitor failures. Complete physical Android/iPhone acceptance, signed builds, email delivery, scheduled/off-server backup acceptance and the existing release approval gates. Native web assets do not constitute newly signed Android/iOS packages.
