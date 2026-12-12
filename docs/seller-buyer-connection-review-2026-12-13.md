# Seller connections and buyer search: engineering review

Reviewed 13 December 2026 (Asia/Bahrain). Scope: the current repository and isolated local tests. No Ubuntu deployment, live supplier activation, payment, external email or OpenAI call was performed.

## Outcome

The architecture supports federated search through several maintained adapters, not automatic access to every website. Keep the existing API-first design. A website's frontend framework is not its catalogue API, business schema, or authorisation. Installing a dependency cannot discover every arbitrary private database safely.

The current PostgreSQL routing index handled one million synthetic supplier records quickly. That is evidence about registry lookup, not million-request concurrency or production readiness. End-to-end search and AI limits are substantially smaller and remain deliberate overload controls.

## Short supplier journey

1. **Add website:** identify public platform hints, allow correction, confirm ownership/authority and business category/location. Resume the website's existing draft rather than duplicate it.
2. **Connect:** show the native API instructions when available; otherwise offer a supported plugin/installer or compatible existing API. Explain read-only purposes, keep credentials server-side, and accept this website's commission terms separately.
3. **Test and connect:** return an actual known item with its supported details/media. Automatic activation runs only when current email, permission, agreement and connection checks pass. A zero-result response is reachable, not a passed catalogue test. Administration pauses remain authoritative.

Each website retains its own configuration, credential revision, test and publication generation. Changing one website must not change another. Revocation invalidates cached offer tokens and future search eligibility.

## Compatibility and easiest honest method

| Website/backend | Current route | Limits and remaining work |
|---|---|---|
| Shopify | Website + dedicated private Storefront token + published test product | Native catalogue/variants/images/video. Merchant-installable OAuth app, trusted buyer-IP handling and real-store scope/version/rate behaviour need separate validation. A token is not permission for unrelated private records. |
| WooCommerce | Public Store API where available; no administrator key for public catalogue search | Parent variable products require exact variant confirmation. Install the WordPress connector when selected service pages/company knowledge are needed. Host/WAF/custom extensions can change compatibility. |
| WordPress services / WooCommerce plugin | Upload maintained ZIP, choose public content, pair and test | Genuine no-source-edit path for supported public records. Real hosting/plugin/version compatibility still requires staging checks. |
| BigCommerce | Approved Storefront GraphQL token and storefront URL | Native adapter exists. App registration/OAuth installation, permissions, GraphQL complexity and real merchant tests remain distinct work. |
| Adobe Commerce PaaS / Magento | Supported public catalogue GraphQL | Adobe SaaS and protected/custom schemas need their own integration; do not treat all Adobe products as interchangeable. |
| Node.js / Next.js / Express | Download current installer, authenticate/select website, install dependency and choose supported source | Owner-maintained catalogue snapshots work through the package. Arbitrary live database mapping is additional integration work. Terminal use is low-code installation, not novice no-code. Do not advertise an unpublished npm package command as available. |
| Existing custom API | Compatible HTTPS endpoint + dedicated credential + test | Authentication, response schema and approved origin must match the contract. Arbitrary REST/GraphQL APIs are not interchangeable. |
| PHP/Laravel, Python/Django/FastAPI, Java, .NET | Compatible existing API or framework-specific developer scaffold | Scaffold files are not equivalent to a completed maintained installer with automatic business mapping. Current dashboard correctly labels PHP/Python installers in development. |
| React, Vue, Angular, static frontend | Connect its actual backend or commerce platform | Never put private connector credentials in browser JavaScript or public environment variables. |
| Wix, Squarespace, proprietary/closed SaaS | Platform-specific authorised API/app integration | Not established as working Agentibe connectors by this review. A frontend script or terminal installer cannot bypass platform restrictions. |

A single search test establishes a narrow capability, not full policies, shipping, booking, media or order-attribution compatibility. Catalogue access and verified paid-order reporting are separate connections.

## Buyer search and receiving structure

Buyer demand -> reviewed structured request -> indexed category/group/country/area shortlist -> bounded parallel supplier calls -> validated, normalised offers -> currency/unit/service-scope comparison -> buyer-approved handoff to supplier checkout.

The receiving boundary already checks HTTPS origins, public DNS addresses, redirects, response type/size, supplier identity and publication state. It does not execute supplier HTML. Search results are source claims. Company knowledge, policy answers and reviews remain distinct evidence; missing information cannot be invented by the model. Selected-offer follow-ups stay with the selected supplier and offer until the buyer chooses alternatives.

Current receiving/presentation rules:

- Maximum 12 selected connections per buyer search, at most two websites per supplier and five retained offers per connection.
- Search supplier calls have a four-second default deadline. This is not an end-to-end four-second promise: database admission, authorisation, persistence and AI add time.
- Different currencies, price bases and non-equivalent service scopes are separated. Current ordering is listed price within those buckets, not a verified best quality or lowest landed-cost ranking.
- Shipping, tax, fees and duties must be confirmed for the quantity/destination before a confirmed total exists. Unknown is not zero.
- Images use the authenticated image proxy and authorised display rights. Videos open validated supplier links when returned. No connector guarantees media that the supplier has not exposed.
- Buyer enquiries use tenant/website-scoped indexed cursor pages, idempotency keys, concurrency checks and durable notifications. The current conversation record has a bounded message array; indefinite conversation history requires a separate message-table/archive design.
- Supplier checkout is still external. Agentibe does not receive buyer funds in this flow. Verified order reporting and supplier commission billing require their own tests.

## Defects corrected during this review

1. Connection-level unsupported requirements are now propagated onto each returned offer and its saved evidence. Previously a delivery/wholesale limitation could survive in attempt metadata but disappear from the offer used for Q&A.
2. Applying the five-offer cap now reports adapter result count, retained count and application truncation, sets non-exhaustive coverage, and keeps `hasMore` true when Agentibe discarded results.
3. Buyer cards display unconfirmed requirements even when the category's missing-field list happens to be empty.
4. Search results explain selected connection/offer counts and limited market coverage; failed/empty searches have useful messages. Partial failure notices no longer expose internal connection identifiers.
5. Snapshot/cache offers explicitly require current availability confirmation. Their supplier observation dates survive into evidence and the offer-details API. Stock/availability fields from snapshots are excluded from selectable live-answer evidence; the freshness limitation is available instead. This does not independently verify supplier data freshness.

## Measured verification

| Check | Result | Practical limit |
|---|---|---|
| Registry with 1,000,000 synthetic suppliers | 200 queries; p50 3.21 ms, p95 4.69 ms, p99 6.94 ms; index verified | Local registry lookup only; one synthetic category/location distribution, no external HTTP/AI. |
| Shared writes | 5,000 documents at concurrency 32; p95 29.65 ms | Component test, not full buyer HTTP load. |
| Distributed worker processing | Four processes; 1,000 jobs completed; 1,000 unique effects; about 5.38 seconds | Synthetic database effects, no external email/payment/push delivery. |
| Twelve-way supplier fan-out | Nine responsive suppliers returned while three stalled suppliers were aborted | Synthetic adapters; real suppliers have variable latency and rate limits. |
| PostgreSQL integration suites | 33 tests passed across commerce, registry, connector bridges, admission, enquiries and buyer assistant | API fixtures; no external provider credentials exercised. |
| Application suite | 642 passed, zero failed, four existing PHP-runtime-dependent skips | Not proof of unsupported PHP installers or real supplier compatibility. |
| Browser result renderer | Desktop and phone widths; coverage, snapshot date, warning and empty states checked | Isolated actual renderer/CSS with synthetic payloads; not every account/device/browser journey. |

One search integration test failed while the million-record bulk insert competed for the same lab database; it passed when rerun separately. This is evidence of resource sensitivity and is not discarded as a production success. Capacity tests must include concurrent writes and background work on the target deployment.

Benchmark evidence: [registry measurements](benchmarks/connection-review-routing-million-2026-12-13.json), [worker measurements](benchmarks/connection-review-workers-2026-12-13.json). Reproduce with `scripts/benchmark-shared-routing.mjs 1000000` and `scripts/shared-load-check.mjs` using their explicit isolated-loopback test flags. Never run these insertion/load commands against the production database.

## Remaining engineering priorities

### Priority 0: define and prove the real capacity target

The current limits are eight active searches per web process, 32 shared searches, and two concurrent searches per supplier. Buyer AI defaults include four concurrent requests and 300 platform requests per hour. These are protection settings, not million-user capacity. Do not remove them or increase them blindly.

Define simultaneous active users, searches/second, queries/day, geographic coverage, p95/p99 complete response time, error rate and AI cost budget. One million registered suppliers, one million daily searches and one million concurrent searches are three different targets.

Before increasing throughput: instrument stage timings and saturation, batch/cache repeated registry policy reads without weakening revocation, budget PostgreSQL pools across replicas, test provider quotas, and add bounded admission/backpressure with clear retry guidance. Load balance stateless web replicas and run independently scaled workers only after failover and lease tests at the intended rate. Current registry/policy reads and health writes make database capacity part of the search critical path.

### Priority 1: complete compatibility and matching coverage

- Provide maintained, versioned installers with explicit source adapters for additional frameworks. Choose by actual backend/data source. Do not claim schema-free automatic mapping.
- Add approved feed/CSV/managed-service onboarding for owners without install rights; label freshness and availability honestly. General scheduled feed ingestion is not completed by adding a snapshot flag.
- Add platform-specific capability checks: known item, exact variant, media, company information, policies, quote/booking semantics, optional order attribution, key revoke/rotate and upgrade rollback.
- Resolve the accepted buyer-description length versus adapter query budgets (public request up to 2,000 characters, native search generally 500 and universal contract 200). Introduce an explicit reviewed short search query while keeping original requirements separately; do not silently truncate away specifications.
- Expand local discovery from exact normalised area labels to verified geographic/service-area routing. Current locality is not a Google Maps radius search.
- Improve candidate fairness and continuation. Deterministic ID ordering and a 100-record candidate window do not establish best-match relevance or fair exposure; unavailable/stale candidates can consume that window before later healthy suppliers. Design this with indexed pagination and measure its worst case.
- Preserve delivery/currency/requirement context consistently when refreshing an offer for handoff. Current saved request projection is narrower than the original request; destination-specific quote tests are still needed.

### Priority 2: end-to-end release evidence

For every supported family, test an authorised real staging supplier: setup without assistance, known goods/services, variants, missing fields, blocked/expired token, rate limiting, WAF response, slow API, images/video, supplier-focused follow-up, quote handoff, external test order/refund, revocation and upgrade. Record setup duration, support interventions, latency and evidence accuracy.

Run a separate mixed-workload HTTP + AI + enquiry soak and failover test, including database loss, worker termination and delayed suppliers. This review does not certify every website, million-search concurrency, zero hallucinations or production availability.

## Current primary sources

Checked 13 December 2026; platform documentation changes and must be rechecked for each released API version.

- [Shopify Storefront reference](https://shopify.dev/docs/api/storefront) and [API limits](https://shopify.dev/docs/api/usage/limits): Storefront buyer traffic and automated traffic have distinct protections. Private server-side calls need correct buyer-IP handling; never treat all upstream calls as unlimited.
- [WooCommerce Store API](https://developer.woocommerce.com/docs/apis/store-api/) and [rate limiting](https://developer.woocommerce.com/docs/apis/store-api/rate-limiting): public catalogue access differs from cart/checkout and authenticated administration.
- [BigCommerce GraphQL best practices](https://docs.bigcommerce.com/developer/docs/storefront/guides/graphql-storefront-api/best-practices): bound active queries and query complexity rather than adding uncontrolled parallelism.
- [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables): public variables can be bundled into browser code; connector secrets belong on the server.
- [PostgreSQL 16 multicolumn indexes](https://www.postgresql.org/docs/16/indexes-multicolumn.html) and [ORDER BY with indexes](https://www.postgresql.org/docs/16/indexes-ordering.html): index shape and bounded selection matter; a fast synthetic lookup alone does not validate the entire application.

## Decision and update rule

Keep API-first, website-isolated connections and bounded federated search. Prefer an existing native API, then a maintained supported plugin, then a compatible existing API/application-specific adapter. Frontend identification is a hint. Automatic publication still requires current permission and a real result. Cached service information never promises a live booking slot.

After each connector or capacity stage, update this report with the exact source version, affected website family, tests, measured workload, limitations and rollback plan. Reclassify a planned connector as supported only after its installation and actual data path pass, not because a scaffold exists. Keep historical claims and newer evidence separate.
