# Buyer-to-supplier connections and network scale

Latest policy: [broad search and shortlist](broad-search-shortlist-2026-12-29.md) replaces the original twelve-live-connection limit below with up to 100 eligible connections, eight concurrent requests per search, a shared limit of 64 supplier requests and twelve shortlisted offers. Earlier measurements and review notes below remain historical evidence.

Reviewed on 29 December 2026. Current work is local and uncommitted. **Update:** PostgreSQL routing regressions and the selective one-million-supplier benchmark now pass. See [classification and matching implementation](supplier-matching-implementation-2026-12-29.md) for current evidence and remaining production acceptance. Earlier blocked-test notes below describe the initial review state.

## What the current architecture does

Buyer demand is reviewed and confirmed before supplier search. PostgreSQL routes by category, business group, country, local area and available coordinates; website technology is an adapter choice rather than a buyer category. The application builds a bounded candidate window, checks publication/access eligibility and queries a small set of authorised supplier APIs or feeds. It does not broadcast a buyer request to the whole network.

Goods, services and other supported categories have different request/offer validation. Shopify, WooCommerce, BigCommerce and Adobe goods adapters coexist with mapped universal/custom APIs and push-catalogue connections. A service website is not automatically a searchable service API. Each supplier still needs a supported connection with usable mapped offers and prices or quotation terms.

| Existing limit or safeguard | Meaning |
|---|---|
| Candidate window | At most 100 deduplicated website candidates; taxonomy expansion itself has a bounded budget |
| Live website selection | At most 12 connections per buyer search, at most two from one supplier |
| Compared offers | At most five retained offers per connection; results explicitly declare non-exhaustive coverage |
| Buyer search admission | Eight active searches per web-process instance and 32 across the shared admission scope |
| Supplier admission | Two simultaneous searches per supplier across application nodes |
| Runtime defaults | PostgreSQL pool defaults to ten per service instance; business worker defaults to four concurrent jobs |
| Eligibility | Verified supplier email, accepted website/API/commission terms, current successful configuration test and unrestricted account |
| Revocation | Rechecks connection generation/current access before retaining offers or performing later actions |
| Purchases | Explicit buyer handoff; buyer payment stays with the supplier; commission needs independent attribution/confirmation |

These limits protect external APIs and the database. They are not measured production capacity or settings to raise arbitrarily. Supplier count, offer count, concurrent buyers and supplier request rate are separate dimensions.

## Routing defects found and patch prepared

1. **Unclassified global search:** the previous fallback combined `SELECT DISTINCT connection_id` with ordering expressions that referenced unselected location fields. The new query carries an explicit priority and deduplicates with grouping.
2. **Global local-first ordering:** the per-group query computed geographic priority but later shortlist/final ordering used only connection IDs. The patch retains the minimum priority through group merging and final connection lookup.
3. **Unavailable supplier crowding:** paused publications could occupy the first 100 routing rows and then be filtered out after the bound, hiding healthy matches beyond that window. The patch checks enabled publication/current-revision health before applying each bound, while retaining the final check.

Three PostgreSQL regressions were added in `backend/integration/shared-routing.test.mjs`. They cover unclassified global SQL/local priority, grouped global ranking and 100 paused connections ahead of five healthy ones. The new test refuses execution outside the isolated high-port/schema runner.

Syntax checks passed. Application regression passed 698 tests with four PHP-dependent skips and no failures. Source inventory matches 152 approved files; whitespace validation passed. **The new PostgreSQL tests and revised million-record benchmark have not executed.** Existing passing application tests do not exercise these SQL paths against PostgreSQL.

## Scale evidence and open design work

The repository contains a historical PostgreSQL routing-only measurement dated 13 December 2026: one million synthetic suppliers, 200 queries, 100 selected candidates, approximately 4.69 ms p95 and 6.94 ms p99. See `docs/benchmarks/connection-review-routing-million-2026-12-13.json`. This excludes external supplier calls, AI, real buyer traffic and transactional writes. It predates the current routing patch and must not be presented as its measured performance.

Further work before million-supplier operations:

- Measure the revised query plans for grouped/unclassified local, foreign, global, geo and unhealthy-heavy datasets. A fast selective laptop lookup alone is insufficient; broad global queries can inspect/sort far more routing rows.
- Establish relevance and exposure/fairness policies. Within a location rank the current ID-based window repeatedly favours the same suppliers; the 100/12 bounds are not market-wide or exhaustive coverage. Add measured, index-friendly diversification/pagination rather than random full-table sorting or claiming a best-market price.
- Replace the stale push-feed sweep's non-paginated `LIMIT 200` selection with a durable ordered cursor or due-work queue. At large network size it does not guarantee inspection of every feed.
- Move push-catalogue search/detail lookup toward bounded database-side matching and indexed offer lookup. The shared catalogue accessor currently loads every unexpired offer for a selected connection into application memory before filtering. Bound total feed/offer volume and benchmark it separately from supplier-directory size.
- Size and distribute worker queues, SMTP/provider quotas, pools, database storage/indexes, backup/recovery and alert ownership using actual throughput. Preserve idempotency, tenant isolation and revocation fencing when adding caches or horizontal replicas.
- Define multilingual classification and clarification for ambiguous buyer descriptions. Current provisional description aliases are not universal language coverage. Suppliers without a company website/domain email need an explicit product/onboarding decision; current signup requires both.
- Run consenting ecommerce and service suppliers through onboarding, real known-offer discovery, no-match/outage/429 behaviour, enquiry/reply and checkout return. Last user-supplied production counts showed zero supplier connections.

The network is architected for indexed selection rather than broadcast, but unrestricted production or million-supplier end-to-end acceptance is not established.

## Execution blocker and local lab

An existing WSL Ubuntu PostgreSQL installation was discovered after the earlier PATH-only checks. A new isolated cluster was started at `/tmp/agentibe-pg-lab-routing-20261229-review`, bound to loopback port 55446, using a synthetic `agentibe_lab` user without production data. The existing WSL main cluster on port 5432 was left unchanged. This WSL instance is on the local Windows computer, not the production VPS.

The next command was blocked by automatic approval review because its execution-review usage allowance was exhausted. The tool explicitly identified this as a review failure rather than an unsafe-action finding. No PostgreSQL test command or benchmark ran. Execution was not retried through a different permission path. The isolated cluster still needs to be stopped using the command below, or retained temporarily while the owner runs verification.

## Verification commands for the local VS Code PowerShell terminal

Run from `C:\Users\DELL\Agentify-VSCode`. These commands target only the isolated local loopback lab. Never replace the URL with the production database URL.

```powershell
$env:AGENTIBE_TEST_PG_URL='postgres://agentibe_lab@127.0.0.1:55446/postgres'
node backend/integration/run-shared.mjs shared-routing.test.mjs shared-registry.test.mjs shared-commerce.test.mjs shared-admission.test.mjs
```

After those checks pass, run the broader shared suite and isolated synthetic benchmark, preserving their output:

```powershell
npm run test:shared
$env:AGENTIBE_SHARED_ROUTING_BENCHMARK='1'
node scripts/benchmark-shared-routing.mjs 1000000
```

The runner creates and removes uniquely owned schemas. The benchmark does likewise and refuses nonlocal or normal-port targets. It is still synthetic routing-only evidence, not a live supplier/buyer load test. Review p95/p99 and the query plan before approving the SQL change.

Stop the newly created local lab when finished, including when tests fail:

```powershell
& C:\Windows\System32\wsl.exe -d Ubuntu -- sh /mnt/c/Users/DELL/Agentify-VSCode/backend/integration/lab/postgres-lab.sh stop /tmp/agentibe-pg-lab-routing-20261229-review 55446 55447
Remove-Item Env:AGENTIBE_TEST_PG_URL -ErrorAction SilentlyContinue
Remove-Item Env:AGENTIBE_SHARED_ROUTING_BENCHMARK -ErrorAction SilentlyContinue
```

Stopping uses the lab's ownership and path checks. It does not delete its files or stop the existing main cluster. No production database, supplier API, AI provider, payment or mailbox was contacted by this scale review.
