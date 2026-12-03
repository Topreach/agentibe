# Supplier Connection Standard and Installation Design
Version 0.4 — research draft | 9 November 2026 | Documentation only

## Purpose and status
Define the common communication standard behind our multi-supplier API driver and an installation journey suppliers can understand. This is a proposed contract, not a published industry standard or working connector. The user authorized this next design/research stage; detailed choices below remain recommendations until accepted.

We propose HTTPS requests and JSON messages as a shared format, with platform-specific adapters. This does not require suppliers to adopt one programming language. Existing supplier APIs remain usable through our drivers; installing our connector is optional where an authorized existing API provides the required capabilities.

## Responsibility split
Our platform handles buyer requirements, language, supplier selection, routing, comparisons, private order planning and approval records. A driver translates between our common contract and one supplier system. An optional supplier-side app/plugin exposes approved capabilities using that supplier's existing product system. Supplier credentials stay on protected servers where required. A website browser snippet may help discovery or display but does not replace authorized backend access.

The working baseline is on-demand search without copying a full supplier catalog. Retention of short-lived offers, order drafts and evidence needs an explicit policy. Webhook catalog replication remains a separate, unapproved proposal.

## Connection routes and evidence
| Supplier system | Proposed installation route | Official evidence and limitation |
|---|---|---|
| Shopify | Authorized app/configuration plus our Storefront driver; reuse existing access where suitable | S1 documents products, carts, checkout and access methods. A particular store's access, product publication, app permissions and wholesale configuration still require verification. |
| WooCommerce | Existing product API for sufficient public search; optional plugin for extra capabilities | S2 documents published-product search; S3 documents extension fields. Wholesale fields are not guaranteed on every store. |
| Custom website | Supplier implements our small server endpoint package or maps an existing API | Proposed route. No universal installer or supported language list has been validated. |
| No installation rights or suitable API | Record as unsupported/pending authorized integration | Do not silently substitute browser scraping or promise universal coverage. |

Official documentation establishes technical mechanisms, not merchant participation, installation time or commercial permission. No app has been installed and no supplier has been contacted.

## Supplier onboarding journey
1. Supplier registers, proves control of the business/site and selects its website platform.
2. The platform shows the appropriate connection route, requested access and purposes.
3. Supplier grants minimum access or installs the proposed app/plugin.
4. Supplier reviews legal seller name/country, dispatch locations, delivery regions, supported languages, purchase modes and enquiry contact.
5. A connection check verifies search, field mapping, currency, variant/pack identity and declared capabilities.
6. Supplier previews how an offer appears, resolves missing information and activates the connection.
7. Supplier can view connection health, change permissions, pause or disconnect. Disconnection stops new calls and invalidates credentials as appropriate; retained records follow the agreed policy.

Connection acceptance checks: approved authority; valid secure endpoint and permissions; successful product query; explicit unsupported capabilities; clear seller/dispatch/destination fields; no private customer data in search results; rate-limit behavior; documented disconnect procedure. These are future verification criteria, not completed tests.

## Proposed common contract
Endpoint names below are illustrative. Version the contract independently from supplier API versions.

| Operation | Minimum behavior | Status |
|---|---|---|
| Connection manifest | Identity, contract version, capabilities, permitted scopes, rate limits, supported currencies/languages and delivery coverage | Baseline |
| Search | Accept structured requirements and pagination; return offers and unsupported filters | Baseline |
| Offer refresh | Recheck selected variant, quantity and price where supported | Optional; indicate unavailability explicitly |
| Delivery quote | Return destination-specific estimate and cost breakdown with exclusions | Optional |
| Enquiry/RFQ submission | Send only an approved supplier-specific message | Optional write operation |
| Cart preparation/handoff | Create supported supplier cart or return a validated product link | Optional write/handoff |
| Health | Distinguish healthy, degraded, unavailable and permission-expired | Baseline |

Search request fields: request ID, contract version, product description, category/attributes, identifiers when known, purchase mode, quantity and unit, selected supplier scope, budget/currency, language, delivery destination at the least detail necessary, deadline and pagination. AI must not add unstated mandatory attributes.

Offer fields: supplier and offer IDs; product URL; title; manufacturer identifiers when supplied; variant and condition; quantity/pack basis; minimum order and price tiers; price/currency; tax inclusion status; stock status and quantity semantics; seller country; dispatch country; destination eligibility; delivery estimate; shipping/duty/fee components; quote expiry when provided; source/retrieval time; supported next actions. Unknown values stay unknown. Price comparisons must use comparable quantities and visibly distinguish exact matches from alternatives.

Envelope fields: request ID, supplier ID, contract version, retrieval time, results, pagination, warnings, unsupported filters and error details. Standard outcomes: success, partial, no match, unsupported, unauthorized, rate limited, timeout, invalid request and supplier failure. No match must not hide a connection error.

## Security, actions and updates
Use authenticated connections for protected data/actions, least privilege, credential rotation/revocation, request validation and bounded request sizes. Public API access does not itself establish a supplier relationship or commission arrangement. Verify supplier endpoints and outbound destinations to prevent arbitrary network access.

Separate read capabilities from message/cart/order capabilities. Before a write, show the buyer exact supplier, content, quantity, costs and personal fields to be shared. Bind approval to that action; material changes require renewed approval. Prevent duplicate writes and record supplier acknowledgement separately from platform acceptance. Search consent is not order consent.

Honor supplier limits; bound parallelism and retries. Expose partial results and coverage, without claiming all suppliers were searched. Start with read-only search and handoff; introduce optional writes only after capability and approval-flow validation. Alerts need an agreed watch, permitted polling/event mechanism and clear trigger; they never authorize orders.

Version changes need compatibility declarations and migration notice. Signed supplier events may invalidate offers or report changes if supported, but need not replicate catalogs. Cache duration, deletions, evidence retention and supported versions remain open decisions.

## Research conclusions and remaining work
Desk research supports platform-specific connectors as a plausible route. It does not establish a single browser program installable everywhere. Proposed first validation: one consenting supplier per candidate platform and a custom-site example, selected after market/category choice. Measure onboarding effort, field completeness, search/refresh latency, failure handling and maintainability. No tests or contacts have occurred.

Open decisions: first market/category and suppliers; local/foreign definition; Single Item meaning; permitted cache retention; stock versus delivery-based alerts; required wholesale fields; write-operation scope; app distribution and support ownership; supplier pricing and commission agreements.

## Evidence register
Checked 9 November 2026. Publisher documentation, not independent performance evidence.
- S1 [Shopify Storefront API](https://shopify.dev/docs/api/storefront/latest): product/cart/checkout capabilities and authentication routes.
- S2 [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products): published product data and search; not all private data.
- S3 [WooCommerce extensible endpoints](https://developer.woocommerce.com/docs/apis/store-api/extending-store-api/available-endpoints-to-extend): product response extensions through plugins.
- S4 [WordPress custom endpoints](https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-custom-endpoints/): custom route mechanism; permissions require deliberate configuration.
- S5 [WooCommerce Store API overview](https://developer.woocommerce.com/docs/apis/store-api/): public-facing product/cart/checkout API; public read access is distinct from permissions for particular operations.

## Revision and stage update
STG-024: connection standard draft and official platform documentation review. Baseline proposal: common HTTPS/JSON contract, existing API first, optional platform-specific connectors, explicit capability declarations and separate approved writes. No new implementation scope is authorized by this document.
After validation, attach supplier evidence and measurements, revise unsupported assumptions, log decisions and preserve earlier versions. Feasibility Report PDF remains v1.8; read it with this draft and the Architecture Review v1.0.

## Technology compatibility and connection selection — v0.2
STG-025 | 9 November 2026 | Research design, not tested compatibility.

User requirement: accommodate supplier websites built using different technologies, including React, JavaScript, Node.js and Angular. Do not require suppliers to rebuild their websites or assume these technologies provide identical installation methods.

### Separate the layers
React is a user-interface library (S6); Angular is a web framework (S7); JavaScript is the language used in these ecosystems; Node.js is a JavaScript runtime (S8). These names do not identify the underlying commerce system or prove that a supplier API is available. A website may combine several technologies. Record front end, server runtime, commerce system, hosting restrictions and integration rights separately.

Proposed architecture: buyer platform → common driver contract → supplier adapter → authorized supplier API/connector → supplier product system. HTTP provides a shared client/server communication mechanism (S9). Our HTTPS/JSON contract is intended to work across implementation languages, subject to actual supplier capabilities and access.

### Compatibility matrix
The following are proposed connection routes, not certified platform support.

| Supplier technology/setup | Connection route | What must be checked |
|---|---|---|
| React, Angular, Vue or plain JavaScript interface | Connect to the authorized commerce/backend API behind the interface | Identify the real data source and supplier-approved access; browser network visibility is not integration permission |
| Node.js server | Existing API adapter first; optional server package implementing our contract | Hosting/install rights, supported runtime, authentication and product-system mapping |
| PHP/custom WordPress server | Existing API or server plugin/endpoint | Versions, permissions, extensions and deployment ownership |
| Python, Java, .NET, Ruby or other server stack | Existing HTTP API adapter or language-appropriate endpoint implementation | API schema, authentication, maintenance and runtime compatibility |
| Shopify/WooCommerce with a customized or headless front end | Prefer the commerce-platform connection, regardless of front-end framework | Actual store configuration, access, published products and optional capabilities |
| Hosted site builder or closed SaaS commerce system | Official API or approved platform app if available | Plan/API restrictions, marketplace approval and whether server installation is possible |
| Static site with products supplied by a separate service | Integrate with that service with authorization | Source ownership, price/stock availability and supported actions |
| Static brochure/manual inventory with no product system | Record capability gap; assess a separate supplier-managed endpoint or onboarding route | Do not imply a script creates stock data, wholesale pricing or checkout |
| Legacy/private API, SOAP/XML or proprietary system | Authorized translation gateway if practical | Mapping effort, schema, access and costs; support remains unvalidated |
| No API and no permission to install a connector | Unsupported/pending connection | Do not silently fall back to scraping |

A JavaScript browser widget is optional for display or onboarding. It is not our universal search connector. Protected credentials and privileged actions belong in authorized server-side integrations. Browser cross-origin configuration matters only where direct browser calls are part of an approved design; it is not a substitute for authentication or permission.

### Supplier setup questions
Ask: Which commerce platform holds your products? Is an official API already enabled? Who can grant integration access? Can you install an app/plugin or deploy a server endpoint? Which capabilities may be shared? Who maintains the connection? Offer an “I do not know” path for assisted assessment rather than requiring technical knowledge.

### Installation package strategy
Propose a common specification and conformance checklist first, then prioritize packages based on actual supplier demand. Candidate packages include a Node.js server package, a WooCommerce plugin and an approved Shopify integration. Packages for other server languages are candidates, not promised deliverables. Framework-specific browser widgets are optional and separate. Do not commit to maintaining every language package before supplier evidence establishes need.

### Future compatibility checks
For each supported combination, record exact versions, hosting model, permissions, mapped fields, supported operations and test date. Check that changing the visible front end does not break a connection that still uses the same commerce API. Verify authentication expiry, missing fields, pagination, rate limits, private-data isolation, disconnection and approval-gated writes. No tests were run in this stage.

### Additional evidence
Checked 9 November 2026. These sources establish technology roles and communication principles, not our connector compatibility.
- S6 [React](https://react.dev/): user-interface library.
- S7 [Angular](https://angular.dev/docs): web framework.
- S8 [Node.js introduction](https://nodejs.org/learn/getting-started/introduction-to-nodejs): JavaScript runtime.
- S9 [HTTP overview](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview): client/server request and response communication.

Revision 0.2: added technology-layer separation, proposed compatibility matrix, installation assessment and future conformance checks. No supplier connection or package has been implemented.

## Confirmed buyer-to-supplier location routing
STG-028 | 9 November 2026 | Direct user requirement.

Local: connect buyers with suppliers in the same confirmed location. The exact city/area/radius definition remains open; same country alone is not the confirmed rule.

Foreign: buyer chooses the supplier country; search connected suppliers based in that country. Keep manufacturing origin, dispatch country and delivery eligibility separate. Do not silently search other countries.

Journey: Local/Foreign → confirm local location or select foreign supplier country and delivery destination → purchase mode → item/quantity → search → private order plan → buyer approval for outgoing actions.

Include search mode, buyer location/destination and selected supplier country in the common request. If coverage is unavailable, let the buyer choose whether to change scope. Buyer language remains independently selectable. This rule supersedes provisional unrestricted foreign and same-country-only local examples. Documentation only; not implemented.

## Buyer location detection and seller location collection
STG-029 | 9 November 2026 | Direct user requirement and proposed handling.

Confirmed: the system can identify buyer location automatically; the buyer can edit the delivery location; seller locations are collected for matching buyers and suppliers in the same location.

Proposed flow: offer location detection with appropriate device/browser permission → display detected area → allow manual location entry or correction → Local/Foreign selection and existing purchase-mode/item journey → use seller location records to find eligible suppliers. If detection is unavailable, denied or inaccurate, manual entry remains available. These are design behaviors, not implemented or tested capabilities.

Keep detected buyer location, buyer-selected local search location and delivery destination as distinct fields. Do not assume detected coordinates are a complete delivery address. Show the current search location and delivery destination clearly. Proposed default: begin local search around detected/confirmed location; if delivery is edited, ask whether local matching should move to the new destination rather than silently changing search scope. This default is a recommendation pending a final journey decision.

Collect seller business location and branch locations with source and update date; preserve seller country, dispatch locations and service coverage separately. Reconcile website/API-sourced addresses with supplier-confirmed records where possible. An office address alone does not prove stock or delivery availability. Recheck supplier eligibility for the actual destination.

Foreign flow remains buyer-selected supplier country; automatic buyer detection does not choose that country. Buyer language stays independently selectable. Before any approved enquiry/cart action, use the buyer's latest reviewed delivery details and share only what that action requires.

Open details: geographical granularity for same-location matching; permitted location precision/retention; how branches and multiple dispatch sites appear; final behavior when delivery destination differs from current buyer location. No particular country is required for the platform design.
