# Agentibe supplier retrieval and evidence pilot

Revision: 2026-11-16. Status: implementation tested with fixtures; real-supplier acceptance pending.

## Implemented in the active VS Code application

The application at `C:/Users/DELL/Agentify-VSCode` now renders authorised supplier images and optional video links, shows an explicit cost matrix, and lets buyers ask questions about each returned offer.

### Supplier media

Shopify search now requests bounded product media, hosted MP4 sources, external-video origin links, preview images, selected variant options and variant images. Supplier media-display approval remains required. Universal v2 media can include `preview_url`. Existing WooCommerce, BigCommerce and Adobe search adapters retain their current image mappings; platform-specific video mappings beyond Shopify remain a follow-up.

Buyer result cards render images and video thumbnails through `/api/offer-image`. The endpoint accepts an existing, short-lived offer token and media index, verifies the buyer search-session owner, and never accepts an arbitrary URL. Outbound requests use public DNS validation, pinned resolution, HTTPS, no redirects, no supplier credentials, a six-second deadline and a four-megabyte response cap. Accepted types are PNG/JPEG/WebP with matching format headers and bounded dimensions. SVG/HTML and images smaller than 16 pixels in either dimension are rejected. This blocks small beacons, not every conceivable tracking image; the supplier can still observe the server's retrieval request. Unsupported formats show an unavailable-image fallback.

The strict `img-src 'self' data:` CSP remains in place. A broad external-image policy is unnecessary because browser image requests go to the same-origin proxy. Video playback is a separate, validated HTTPS supplier link, not an automatically embedded frame or downloaded video. No video-content understanding is claimed.

### Confirmed cost and scope matrix

Each returned offer includes `costComparison`, with quantity, currency, base amount/basis, subtotal, shipping, tax, duties, fees and total-confirmed-price status. Estimated components remain explicitly estimated. Complete totals require matching quantity, destination and currency and every charge explicitly confirmed, including applicable zero-value charges. Missing charges never become zero.

Suppliers using custom listings can return `price.costQuote`; universal v2 maps `price.cost_quote` to it:

```json
{
  "quantity": 2,
  "destinationKey": "{\"country\":\"BH\",\"area\":\"Manama\"}",
  "currency": "USD",
  "shipping": {"amount": 20, "status": "confirmed", "sourceUrl": "https://supplier.example/quote"},
  "tax": {"amount": 10, "status": "estimated", "sourceUrl": "https://supplier.example/quote"},
  "duties": {"amount": 0, "status": "confirmed", "sourceUrl": "https://supplier.example/quote"},
  "fees": {"amount": 0, "status": "confirmed", "sourceUrl": "https://supplier.example/quote"}
}
```

This example deliberately does **not** produce a complete confirmed total because tax is estimated. `destinationKey` is JSON serialization of the request destination, or the `{country: buyerCountry, area: searchArea || null}` fallback. This is an initial explicit connector contract; native shipping/tax quotation integrations are not yet implemented. The matrix is informational and does not change the BigInt commission ledger.

Service offers are grouped further by declared mode, duration and deliverables. The original currency/price-basis field remains compatible. Listed-price ordering remains labelled as such; Agentibe does not claim the lowest total, equivalent quality or an overall best offer where evidence is incomplete.

### Evidence-backed buyer questions

The buyer can ask about a specific offer through `/api/offer-answer`. The server loads its own saved offer by session-owned token; it does not trust client-supplied product facts. Sourced specifications, descriptions, supplier identity, price, cost status and explicitly sourced supplier policies are eligible evidence. Universal v2 can supply `supplier_policies` entries with `{value,status:"supplier_claim",sourceUrl}`. This does not automatically fetch reviews, policies or delivery quotes missing from the connection.

The existing OpenAI configuration is reused. The Responses API returns only bounded evidence IDs and an unconfirmed flag under a strict schema. The application validates IDs and displays original source facts and links. The model cannot insert generated claims into the answer text. Missing/unsupported answers carry: “Not confirmed by the supplier—verify on their product page before ordering.” Supplier text and questions are treated as untrusted input. Supplier statements remain claims, not independent verification.

The route has per-session limits, a two-request global concurrency cap and a 30-second API timeout. Image requests also have session/concurrency limits. Existing offer snapshots expire after ten minutes; a new search is required afterwards. These are process-local limits, not a distributed quota system.

## Validation completed

- All 221 tests passed in the final complete regression run, including ten new regression tests for media, evidence, costs, ownership/origin protection and partial failures. Displayed total arithmetic uses currency minor units, and multi-project service subtotals remain unconfirmed when scope is ambiguous. The test log is `work/pilot-regression.log` in the research workspace.
- Isolated Edge browser checks passed at 1440, 768, 390 and 320 pixels. Supplier image/preview rendering, external video link, evidence answer/source, missing-data notice and partial-supplier notice worked without browser script errors. Media and supplier responses were test fixtures.
- One small live OpenAI request used synthetic data and the previously authorised existing credential. It selected the supplied 32GB RAM fact and marked an absent two-year warranty as unconfirmed. No real supplier or buyer information was sent in that check.
- No real supplier was activated, no payment was enabled, and no website compatibility or latency result was invented.

## Manual acceptance gate for each real pilot supplier

Use three to five consenting suppliers, covering Shopify, WooCommerce and a custom goods/service adapter. Record website, actual backend/platform/version, authorised account/operator, allowed API scopes, media permission, connector version and evidence references. Do not publish a broad compatibility claim before these checks pass. Existing operator approval remains required; this checklist supplements it and is not automatically inferred from a passing health check.

| Check | Required evidence | Current real-pilot status |
|---|---|---|
| Search and identity | Compare live SKU/variant/options, price currency/basis and stock with the supplier's own display; record unsupported filters and pagination. | Not run |
| Images | Real CDN and variant images load in desktop/phone browser; no permission bypass; broken/unsupported formats show a fallback. | Not run |
| Optional videos | A known video product returns a valid watch link/thumbnail; video absence has no invented placeholder. | Not run |
| Evidence answers | Answer known specs/policies and multi-part questions with source facts; unknown warranty/delivery and prompt-injection cases stay qualified. | Not run |
| Comparison | Equivalent variants/scope are reviewed; destination/quantity/currency match any charges; unknown/estimated amounts remain labelled. | Not run |
| Failure resilience | In a controlled test harness, timeout/401/429/500 and malformed responses preserve other offers, show a partial-status notice and expose no credentials. | Not run |

Record p50/p95 latency for search, image rendering and answer generation separately, the request/sample count, supplier/API region, timeout rate and coverage. The configured four-second search deadline is a bound, not a measured global speed guarantee. Do not create production outages to test failure handling.

Pilot evidence must also cover catalogue permissions, read-only approval, service-scope limitations, no cross-buyer offer access, checkout recheck and commission attribution. Live financial collection remains disabled.

## Remaining work

Native video mappings for other platforms; native shipping/tax quotes; broad policy/review retrieval; multilingual Q&A presentation; additional image formats where justified; semantic relevance/prompt-injection evaluation across realistic questions; richer equivalent-product matching and currency comparison; real-supplier acceptance; distributed resource limits, production CDN/media caching and measured load/latency tests. No support claim for every website, every question or million-supplier search performance is justified by this stage.

## Sources checked

- [Shopify Product](https://shopify.dev/docs/api/storefront/latest/objects/Product): images, media and variants.
- [Shopify Video](https://shopify.dev/docs/api/storefront/latest/objects/Video): video sources and preview images.
- [Shopify ExternalVideo](https://shopify.dev/docs/api/storefront/latest/objects/ExternalVideo): `originUrl`; `embeddedUrl` is deprecated.
- [OpenAI Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses): strict response schema, refusals and incomplete-response handling. Schema compliance does not establish factual correctness.

## Updating after each supplier test

Append the date, supplier/connector version, operator, six check results, evidence links, latency measurements and limitations. Record failures as unresolved; attach the corrective revision and rerun affected checks. Update the master research register with implemented versus verified status. Publish only the capability set actually demonstrated by that supplier connection.
