# Broad supplier search and twelve-option shortlist

Implemented locally on 29 December 2026. Not deployed to Ubuntu.

## Buyer flow

The existing conversational assistant builds a reviewed demand. After the buyer confirms, the search checks up to **100 eligible connected websites** and presents up to **12 matching offers**. Trusted callers can select a smaller source budget, including 50. The public request body cannot raise the hard limit above 100.

These are authorised supplier connections, not arbitrary websites found through a general web-search engine. The available network may contain fewer eligible connections. No supplier contact message, quotation request, reservation, order or payment is automatically created by searching.

## Retrieval limits

| Limit | Behaviour |
|---|---|
| Candidate window / source budget | Up to 100 connections, following existing category, location, publication and account eligibility checks |
| Concurrent retrieval | At most 8 supplier searches per buyer search |
| Shared supplier network | At most 64 active supplier requests across upgraded PostgreSQL web nodes |
| Per-supplier shared limit | Existing 2 active searches retained |
| Connections per company | Existing maximum 2 retained |
| Per-source deadline | Existing configured deadline, normally 4 seconds |
| Retrieval time budget | 25 seconds; queued work not started after expiry, and in-flight work uses the remaining budget |
| Source response | Up to 100 adapter listings validated; retain up to 5 relevant/comparable candidates per connection |
| Buyer output / saved offers | At most 12 offers, with session ownership and connection generation fencing retained |

The retrieval budget excludes connection preparation and final database checks. The shared search lease is 60 seconds. Capacity-limited and overall-deadline work is disclosed separately and does not damage supplier health records. Genuine source timeouts still use the existing health policy. A slow network can produce a partial search before 100 sources are attempted; no completion or latency guarantee is made.

## Selection

Offers must pass category/scope validation. Within a source, requirement quality and compatible price groups are considered before the five-offer retention limit, so a relevant offer after the source's first five can still qualify.

Final selection deduplicates identical source offers and excludes known requirement conflicts and explicit service-budget overruns. Unconfirmed claims remain eligible with visible questions; uncertainty is never converted into verified quality. Evidence tiers consider conflicts, non-comparability, unresolved requirements and sourced matches. Equal-quality comparison groups interleave rather than comparing nominal monetary amounts across currencies or price bases. Supplier diversity is preferred within equal-evidence tiers; weaker matches cannot displace stronger ones merely to introduce another supplier. Prices retain their existing within-group ordering and do not establish final cost when charges are unknown.

The API returns `searchCoverage` with selected, attempted, responding, omitted and unstarted counts, and `selection` with considered offers/suppliers, conflict exclusions, shown counts and method. `registry.maximumConnections` is now 100 by default; `registry.shortlistLimit` is 12. Only shortlisted offers receive buyer tokens and are persisted. No database schema change is required.

## Presentation

The buyer review explains the 100-source/12-option distinction. Results show considered supplier counts separately from the displayed shortlist; a requested count is not inferred from the number of product offers. The compact comparison table, expanded dialog and photo gallery remain available. A collapsible explanation records search coverage and selection limits. Missing fees, supplier claims, mixed currencies and different service scopes remain explicit.

## Verification

Focused unit scenarios cover 100 calls with peak concurrency eight, a 50-source budget, overall deadlines and cancellation, isolated supplier timeouts, better offers beyond the initial five, late-arriving low-price candidates, currency separation, known-conflict exclusion, deduplication and evidence-first diversity.

The isolated PostgreSQL run passed **17/17 integration cases** across broad search, admission, commerce and routing. The broad scenario created 100 independently registered, email-verified, approved and published synthetic supplier accounts with dedicated encrypted credentials, called the real adapters against controlled HTTP fixtures, retained the correct 12 offers and checked exactly 12 session-owned records. A 50-source run also passed. Filling all 64 shared network slots blocked outgoing supplier calls without marking APIs unhealthy. Existing revocation, ownership, supplier pressure and routing checks passed.

The first integration run exposed missing acquisition of the network lease and incorrect shortlist placement before persistence; both were corrected and the rerun passed. Earlier root checks also identified two tests still asserting the old twelve-source cap and the expected stale homepage-preview fingerprint. Those expectations/captures were updated. Initial logs are retained rather than represented as successful runs.

Evidence: `work/broad-search-unit*.log`, `work/broad-search-postgres-verified.log`, `work/broad-search-browser.log`, `work/broad-search-contracts.log` and `work/broad-search-{desktop,phone,small-phone}.png`. Final aggregate application and browser results are recorded separately. These tests do not establish supplier availability, verified quality, production throughput or world-wide discovery.

Final aggregate checks: **821 application tests passed** with four PHP-dependent skips; **111 full web acceptance checks passed** across desktop, 390px and 320px, including the expanded shortlist accessibility scan; **37 PostgreSQL cases passed** across eleven cleaned isolated schemas (17 broad-search/admission/commerce/routing plus 20 favourites/recommendations/enquiries/quotations/runtime/bridge/media compatibility cases). **18 contract checks passed**, with two PHP-dependent skips. The final scope-notice wording also passed all sixteen focused scope/broad-search regressions. Both native web bundles rebuilt; these are not newly signed mobile releases. Connector inventory matches 158 approved sources. The temporary PostgreSQL lab was stopped; the main cluster was not stopped.

## Deployment acceptance

Deploy all shared web nodes consistently so they participate in the same network admission policy. Run real goods/service/asset searches against approved suppliers, measure aggregate database and supplier latency under concurrent buyers, and verify proxy/service timeouts and API quotas before enabling production traffic. The current Nginx configuration allows 65 seconds for proxy reads; the 25-second retrieval budget does not certify total end-to-end duration. Preserve the existing backup, email, device/store, provider-configuration and release-approval gates.
