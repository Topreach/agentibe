# Global Supplier Connection Evidence Matrix
Version 1.0 | 9 November 2026 | STG-032 | Official-source desk research

## Scope and evidence status
This stage examines representative connection systems, not approved supplier partnerships. It supplements the Journey-to-API Capability Matrix and preserves the global buyer/supplier design. Countries and regions are context for research breadth, not platform restrictions or proof of worldwide delivery. No merchant has authorized access, installed an app or been contacted during this research. No API calls or tests were performed.

D = documented mechanism; U = unverified for our use or a particular supplier; L = limited source visibility. None is tested or approved for production.

## Representative systems
| ID / connection | Type and documented capability | Access/installation implications | Gaps and next evidence |
|---|---|---|---|
| G01 Shopify | Store-specific commerce API; product search with pagination/filters is D (S1) | Our driver needs suitable store access; actual authorization U. Frontend framework does not determine eligibility | Seller/branch geography, wholesale context, delivery, enquiries, watches and commission U; use previous variant/cart evidence separately |
| G02 WooCommerce | Store-specific public product search and published product data D (S2) | Basic public search may not require our plugin; optional extension for missing fields remains a proposal | Public endpoint does not establish participation or access to protected data. Per-store configuration, wholesale and write capabilities U |
| G03 BigCommerce | GraphQL storefront product queries and authentication routes D (S3) | Current docs recommend private tokens for server-to-server requests; browser tokens and server tokens must not be conflated | Actual merchant approval, searchable filters, quantity terms, delivery, RFQ, watches and attribution require focused checks |
| G04 eBay | Marketplace buyer Browse API searches listings using keywords/categories/identifiers and filters D (S4) | Candidate marketplace driver; app access, permitted use and applicable terms remain U | No inference that marketplace region or item location equals legal supplier country. Production eligibility, shipping, affiliate attribution and write access need separate evidence |
| G05 Salla | Merchant-scoped OAuth and permission scopes D (S5); regional commerce-system example | Candidate authorized store connector, not an open all-merchant search API. Request minimum relevant access | Product-search semantics, scope eligibility, branch data, buyer-facing reuse, enquiry/cart and commissions U |
| G06 Lazada | Official indexed documentation describes seller authorization for business/product/order data (S6), L | Treat as a merchant-authorized route candidate, not unrestricted buyer search | Page yielded no readable body in this session. Endpoint scope, search support, country context and reuse rights remain U; do not fill gaps from third-party tutorials |
| G07 Mercado Libre | Official item/search reference discovered (S7), L | Access model and buyer-search suitability unresolved in this review | Full page returned 403; index snippet is insufficient to certify capabilities. Needs an accessible official reference or official confirmation |
| G08 Alibaba.com wholesale | No sufficiently clear official product-search access evidence established in this search | Pending access research, not a rejected provider | Do not assume an unrestricted product search/RFQ API from consumer sourcing features or unofficial scraper services |
| G09 Custom/legacy website | Proposed adapter to an authorized REST/GraphQL/legacy interface or new supplier endpoint | Implementation language can differ; common contract is our proposed translation boundary | Actual documentation, hosting rights, fields and support owner required; no certified package exists |
| G10 No API/install permission | No usable connection established | Pending/unsupported for current API baseline | Do not claim a universal browser script or silently use scraping |

Salla, Lazada and Mercado Libre broaden the systems considered beyond the previously examined storefront APIs; this sample does not establish geographic coverage in every region. Legal supplier location must be collected separately.

## Driver families and design consequences
1. Direct storefront driver: query one connected merchant's buyer-facing commerce data. Preserve store context and data limitations.
2. Marketplace buyer driver: search eligible marketplace listings under marketplace-specific permissions; map listing/seller identities carefully.
3. Merchant-management adapter: access an authorizing merchant's system with restricted scopes. Do not expose administrative/customer data or assume management privileges are suitable for public buyer searches.
4. Custom/legacy gateway: translate authorized supplier capabilities into the common contract only after evidence review.
5. Unsupported/pending: publish the capability gap internally rather than invent an automatic connection.

A shared API contract makes responses consistent; it does not make permissions, pricing, wholesale terms or checkout functions identical. Our router must select eligible supplier records by the buyer's local location or selected foreign supplier country before dispatch, or apply explicitly documented filtering where the marketplace contract requires it. Do not show unverified seller location as confirmed.

## Location and buyer journey fit
Maintain detected buyer location, editable delivery destination, supplier business/branch location and dispatch location separately. A marketplace name, endpoint country or currency is insufficient proof of seller location. For foreign searches, use the buyer-selected supplier country; show dispatch country and destination eligibility separately. If evidence is insufficient, mark the offer's location status unknown and do not claim it meets a confirmed geographic filter.

These sources do not resolve local area/radius, delivery-address versus current-location search anchor, Single Item meaning or notification triggers. Those remain design decisions.

## Practical research priorities
Proposed order, not an implementation commitment:
- First: complete direct-store mapping for Shopify, WooCommerce and BigCommerce, including authorization and buyer-facing field use.
- In parallel in the research plan: assess Salla merchant integration and eBay buyer search as contrasting driver models. This is a sequencing recommendation, not a multi-agent task.
- Hold Lazada/Mercado Libre/Alibaba.com capability claims pending readable official evidence.
- Research custom connection packages only against real supplier systems; do not promise packages for every language.
- For every candidate, separately investigate legal seller geography, quantity pricing/MOQ, destination delivery, quote/RFQ, stock watches, data rights and commissions.

Read-only public research can proceed. Merchant outreach, credentials, technical pilots and app installations are not authorized by this document.

## Source register
Checked 9 November 2026; official publisher documentation. No accuracy/performance measurements.
- S1 [Shopify search](https://shopify.dev/docs/api/storefront/latest/queries/search): product search/pagination/filter mechanism.
- S2 [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products): public product collection and published-product limitations.
- S3 [BigCommerce GraphQL overview](https://docs.bigcommerce.com/developer/docs/storefront/guides/graphql-storefront-api/overview): product queries and browser/server authentication distinction. The reviewed page specifies private tokens for server integrations and time-bounded migration for older storefront tokens; verify again before any build.
- S4 [eBay Browse API](https://developer.ebay.com/develop/api/buy/browse_api): buyer-facing listing search. The requested detailed method URL redirected here; no detailed shipping/location guarantees inferred.
- S5 [Salla authorization](https://docs.salla.dev/421118m0): scoped merchant authorization. Only authorization mechanisms are treated as established here.
- S6 [Lazada seller authorization](https://open.lazada.com/apps/doc/doc?docId=108260&nodeId=10533): official indexed excerpt supports seller authorization; full-body retrieval had no readable lines. Confidence limited.
- S7 [Mercado Libre items/search](https://developers.mercadolibre.com.ar/es_ar/api-docs-es/items-y-busquedas): official reference discovered; body returned 403. Recorded as unresolved, not positive capability validation.

Search without sufficient evidence: official Alibaba product-search access not established. This is a research gap, not proof no suitable API exists.

## Revision and next stage
Revision 1.0: ten connection cases, explicit evidence limits and driver-family consequences. No real suppliers activated or tested. Feasibility PDF remains v1.8.

Next focused research should resolve the strongest remaining transaction gaps: seller-location evidence, destination delivery and wholesale/quote capabilities on the better-documented systems. Record exact scopes, context restrictions and source dates; keep unsupported claims open. Preserve source changes and revision history in the master register.

## Implementation follow-up — 5 December 2026

This section supersedes the historical desk-research status only for the checks explicitly recorded here. It does not certify every website technology or live merchant.

BigCommerce search now requests at most four gallery images and four videos per product, with ten products per search. The normalizer removes duplicate/unsafe media URLs, preserves supplier display permissions, and reports gallery truncation. Exact variant prices remain unconfirmed in this native search path; parent prices must not be presented as selected-variant prices. A real authorized BigCommerce store test remains required.

WooCommerce basic Store API and the installed WordPress connector are distinct connection methods. The basic API mapping supplies product images and bounded product search; the WordPress connector already has opt-in video-attachment sharing. Videos must be attached to the relevant product/service and permitted for sharing. This is not automatic support for every third-party video plugin.

A framework name is not a catalogue interface. Custom React/Vue/Angular frontends connect through their backend or a supplier-installed adapter. Product/service search, lookup, business knowledge and policies are separate capabilities. Missing policies, address, stock, video or shipping terms must remain unconfirmed rather than invented. Closed platforms without authorized API/install access are pending, not universally connected.

Verification: 566 application tests and 20 cross-language contract tests passed with no skips. New tests cover BigCommerce media bounds, unsafe URLs, permissions, duplicates, query nesting and truncation. These are local/simulated tests, not proof of live platform compatibility or million-request throughput. Existing routing shortlists suppliers by business group and location; the eight-active-search guard remains. Shared infrastructure, enquiry pagination, distributed limits, retry-safe creation, failover and staged load tests remain release gates.

Official references reviewed:
- BigCommerce product/media schema: https://docs.bigcommerce.com/developer/api-reference/graphql/storefront/types/objects/product
- BigCommerce variant semantics: https://docs.bigcommerce.com/developer/docs/storefront/guides/graphql-storefront-api/products-and-catalog/variants


### BigCommerce variant follow-up

Native search now retrieves at most five variants per product and exposes distinct product/variant identities with the supplier-returned variant prices when price visibility is explicitly confirmed. Hidden or missing prices remain unknown. A bounded exact-variant lookup rechecks identity, price and purchasability before handoff; revoked access, missing variants and changed identities fail closed. Option-label matching, supplier checkout preselection, shipping, modifier costs and live inventory reservation remain unconfirmed. A real authorized BigCommerce store test is still required. These additions supersede the earlier parent-only mapping limitation, not the remaining compatibility gates.

The reviewed connector/enquiry inventory now explicitly includes the new media/variant and routing/reliability modules. The current implementation is technology-neutral at the adapter contract boundary; this is not certification of every website, framework, third-party plugin or closed platform.
