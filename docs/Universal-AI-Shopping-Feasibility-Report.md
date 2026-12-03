# Universal AI Shopping Platform Feasibility Report

Version 1.9 | 9 November 2026 | Prepared for the project owner

## 1 Executive assessment

The intended product is a global buyer-supplier connection platform using a **multi-supplier API driver**. It translates one buyer requirement into authorized supplier-specific searches, combines sourced responses and helps prepare a private order plan. Buyers choose Local or Foreign; a Foreign search includes selection of the supplier country. The system can identify buyer location, buyers can edit delivery location, and supplier locations are collected for matching. Buyer language is independently selectable.

Technical feasibility is supported by documented commerce search, variant, cart, delivery and B2B/quotation mechanisms. Those mechanisms differ across platforms and require suitable access, merchant configuration and buyer context. No supplier has been connected, tested or activated. Commercial differentiation, supplier participation and financial viability remain unproven.

The recommendation is to continue global architecture research and capability validation, then undertake a separately authorized controlled pilot if gates pass. **No particular launch country is required to continue this design.** Representative countries, destinations and categories can be used as validation cases without restricting the global product scope. Global design does not promise every supplier, destination or product is supported.

| Dimension | Assessment | Evidence still required |
|---|---|---|
| Architecture | Plausible using established integration patterns | Authorized supplier access and correct mappings |
| Location and experience | Defined direction; detailed choices open | Local area boundary, location accuracy and delivery-change behavior |
| Supplier operations | Capability-specific and conditional | Participation, maintenance owners and onboarding checks |
| Commercial | Unproven in an established competitive field | Measured buyer advantage and attributable revenue |
| Financial | Illustrative scenarios only | Full workload, support, acquisition and commercial evidence |
| Regional operations | Global design; transaction-specific validation | Applicable permissions, delivery and legal review |
| Production readiness | Not established | Authorized tests and explicit acceptance decisions |

This revision consolidates research register v0.28 and the journey, connection, evidence and acceptance documents. It does not authorize implementation, outreach, payments, app installation or release. Earlier financial and schedule examples have not been re-estimated for the current scope.

## 2 Project definition and boundaries

### 2.1 Confirmed direction
The user's confirmed direction is global connection between buyers and suppliers through multi-supplier API drivers. Local connects suppliers and buyers in the same location. For Foreign, the buyer chooses the supplier country. Buyer location may be identified automatically, delivery location is editable and seller locations are collected for matching. Google Maps is the selected location-service approach; it does not replace supplier evidence or delivery eligibility checks.

Differentiate wholesale, retail and single-product requests. Assist private order planning and obtain buyer confirmation before sending requests or performing outgoing supplier actions. Provide supported availability alerts. Let buyers change language independently of location. Account for websites using React, Angular, JavaScript, Node.js and other technologies; the authorized product system, not the visible framework, determines connection route. Advertising addresses both buyers and suppliers. Maintain a living research record.

### 2.2 Working boundaries and proposals
No full catalog replication, supplier-hosted payment, complaint assistance and supplier-led refunds are reported historical boundaries whose original statements are not all available. Preserve their provisional status. They are not a legal determination of the platform's role.

Detailed endpoint names, packages, status models, review roles, cache retention, account requirements and multi-supplier plan grouping remain proposals. A standard communication contract is not a universal programming language or a working installer for every website. Browser scraping, catalog replication and automatic cart insertion from the supplied architecture are not adopted by attachment alone.

### 2.3 Meaning of universal
Universal means an extensible global architecture across supplier systems, places, categories and languages. It does not mean exhaustive coverage or permission to query every merchant. Display actual supported capabilities and coverage. Validation can use varied representative cases; choosing a single country/category is not a prerequisite for continuing architecture research.

## 3 Research basis and evidence quality

This consolidated report reflects the master research register through v0.28 and companion documents produced through STG-034. Earlier stages 1-13 were not recovered in the accessible history; the original completed Stage 15 was not evidenced. Preserve historical provenance limitations.

Evidence classes are direct user requirement, publisher-documented mechanism, proposed design, planning assumption, supplier-confirmed access and tested behavior. No integration in this research is supplier-confirmed or tested. Public documentation and vendor claims do not establish actual store access, performance, legal clearance or participation.

The supplied Architectural Feasibility Report informed the common driver interface, routing, normalization and progressive-result design. Its claims of universal access, perfect real-time accuracy, zero liability, fixed latency and proven exceptional margins were not adopted. Its model/API versions and proxy/caching proposals are not approved dependencies.

Official-source research on 9 November 2026 expanded the connection review to BigCommerce, eBay, Salla and limited-source regional marketplace candidates. Source failures are recorded as evidence gaps, not proof a capability does not exist. No interviews, installed apps, supplier API requests, orders, load tests or accuracy benchmarks were performed.

## 4 Customer problem and market feasibility

### 4.1 Buyer and supplier value

The target buyer wants to find a suitable product, understand meaningful differences, know whether nearby suppliers can actually serve them and shop in a language they understand. The proposed service reduces the need to visit many supplier sites and manually reconcile model names, shipping costs and warranties.

Suppliers may benefit from qualified referrals, a manageable integration rather than manual catalog entry and access to buyers who use a different language. Their participation will depend on incremental sales, acceptable fees, access controls and a clear allocation of customer-service responsibility.

The most promising initial categories are those with identifiable models and material purchase decisions: for example, appliances, electronics or selected equipment. These are candidates for evaluation, not market-demand findings. Fashion fit, bespoke goods, regulated products and complex services need different matching and compliance rules and should not be assumed to work identically.

### 4.2 Competitive position and referral models

A detailed official-source review of twelve services/product families confirms substantial overlap with the proposed platform. The user specifically identified Honey, Capital One Shopping and Google Shopping referrals. The companion Competitive Review records the evidence, limitations, feature comparisons and proposed matched-task benchmark.

| Comparator | Documented overlap | Implication for our project |
|---|---|---|
| Honey | Seller/deal comparison, price-drop watches, eligible merchant commissions and rewards | Comparison, alerts and referral income are established; complete coverage is not guaranteed |
| Capital One Shopping | Coupons, seller comparisons, notifications, eligible commissions and rewards | Strong overlap with retail savings/referrals; reviewed U.S. terms exclude resale and impose attribution/eligibility conditions |
| Google Shopping | Free product listings and merchant handoff; separate Shopping ads; AI discovery and local services | Referral traffic is not automatically a purchase commission; paid ads are a different mechanism |
| Accio Work / Alibaba sourcing | Requirements, quantities, supplier comparisons, approved outreach and negotiation | Strong overlap with our wholesale and messaging workflow |
| Shop and other AI shopping services | Natural-language discovery, checkout preparation/approval and selected notification features | Buyer approval and language-aware discovery are not demonstrated unique features |
| Tradeling and supplier-sourcing platforms | RFQ/procurement, bulk terms, supplier workflows and approvals | Regional/B2B competition must be assessed alongside consumer tools |

Sources E27–E30 cover the named services; the companion review links the broader sources, including official OpenAI documentation for ChatGPT commerce. Documented capability is not an independent benchmark of accuracy, fulfillment or regional coverage.

The strongest conclusion is **technical feasibility with unproven commercial differentiation**. “Local/Foreign,” “Wholesale/Retail/Single Item,” language choice, order planning and buyer confirmation may combine into a useful experience, but the combination alone does not prove unmet demand or defensibility. No exact all-requirements equivalence with a single competitor is established, and no uniqueness claim is justified by that uncertainty.

Recommend comparing the same real buyer tasks across explicitly recorded representative destinations/categories against existing services and direct supplier shopping. Evaluate useful coverage, correct variants, total known cost, completion effort, response quality, language comprehension and buyer/supplier willingness to switch. Consider a focused build, integration/partnership or using an existing service based on those outcomes.

The working affiliate/commission model also needs a precise definition. Merchant-paid sale commission, buyer rewards, user-invite referral bonuses and paid advertisements are distinct. If rewards are later introduced, deduct their cost from collected commission; they are not a confirmed project requirement. Wholesale/negotiated orders require their own eligibility and attribution checks.

### 4.3 Market sizing method

No total-addressable-market number is asserted: a credible global estimate needs supported regional/category evidence, coverage and adoption assumptions. Use a bottom-up study for evidenced segments, avoiding double counting across regions:

Eligible buyers in an evidenced geography × annual relevant purchase occasions × realistic reachable share = addressable shopping occasions.

Then measure supplier coverage, visit-to-search conversion, useful-result rate, purchase conversion, attribution and repeat use. Do not multiply total regional ecommerce sales by an arbitrary share and call it obtainable revenue.

Proposed validation: interview 20 target buyers and 10 suppliers; observe representative shopping tasks; secure 5–10 supplier expressions of interest; compare the proposed experience with buyers' current methods. These counts are research planning choices, not statistical proof of demand.

### 4.4 Learning from public buyer product requests

Confirmed research direction REQ-022: study online buyer product demands to learn useful patterns for the platform. The first stage reviewed five public buyer-discussion threads across appliances, PC components, packaging, furniture and event flowers, with official sourcing-workflow and trend-measurement guidance.

Observed needs include durability/use requirements, component compatibility, low-minimum customized packaging, delivery within a budget and bulk event purchasing. These are qualitative examples, not representative market-demand measurements. Commenter product/supplier advice was not validated or adopted.

The companion Buyer Product Demand Research and Design Learning Register records source links, paraphrased observations, design implications, 18 proposed need patterns and 12 category workstreams. It is a living coverage library rather than a claim to have captured every possible demand.

Proposed design additions are category-specific clarification, purchase purpose separate from buying mode/quantity, existing-equipment and compatibility fields, dimensions/access needs, samples/customization and required arrival. Carry confirmed relevant conditions into the reviewed order plan and availability watch. Ask necessary follow-ups after the item description, preserving the buyer's scope and language choices.

Alibaba's RFQ guidance illustrates structured quantity/specification/delivery requests. Google Trends provides normalized search-interest information rather than verified purchase counts. [E24, E25] No Trends series, regional demand ranking or sales-volume analysis was performed in this stage.

Further research should broaden source families, languages and representative regions without imposing an exclusive launch geography. Learning here means a reviewed design/scenario library, not automatic model training or unrestricted copying of buyer posts.

## 5 Product design and information structure

### 5.1 Buyer interface
Proposed screens are entry/language; location confirmation; Local/Foreign and supplier-country selection; purchase mode; product description/clarification; requirement summary; search results/comparison; private order planner; enquiry/action review; replies/supplier handoff; watches; preferences/help. Screens may be combined after usability evaluation.

Location, selected supplier country and language should be visible and editable. Results show supplier identity, product/variant, unit/pack basis, MOQ, price/currency/tax basis, stock meaning, source time, dispatch origin, destination coverage and missing charges. Examples of useful labels are “Shipping not yet quoted”, “Different pack size” and “Supplier location unverified”.

Account versus guest access and exact sign-in points remain open. Do not introduce account requirements solely because a draft screen list includes preferences or history.

### 5.2 Supplier and operations interfaces
Supplier screens cover participation, business/branch locations, connection assessment, permission/setup, capability mapping, preview/acceptance, enquiries/replies, health and pause/disconnect. Suppliers should not need to rebuild their front ends or manually re-enter a full catalog under the working boundary.

Operations needs scope-specific activation, evidence review, mapping exceptions, incident ownership, quote/action reconciliation, complaints and commercial reconciliation. Supplier staff and platform operators have separate permissions.

### 5.3 Design principles
Preserve buyer constraints and choices. Do not silently widen a country/area search, substitute a variant or infer missing charges as zero. Distinguish a private plan, approved enquiry, prepared cart, supplier acknowledgement and completed purchase. Display partial search coverage and uncertain information. Keep implementation detail out of buyer screens unless it explains a meaningful limitation.

## 6 Buyer journey

1. Let the buyer select language and offer location detection with appropriate permission. Allow manual entry/correction if unavailable or inaccurate.
2. Ask Local or Foreign. Local displays the confirmed search location; Foreign asks the supplier country. Delivery remains editable and separate.
3. Ask purchase mode, then product description, quantity/unit and relevant constraints. Clarify missing material details without inventing attributes.
4. Show the requirement summary: scope/area/country, mode, item, quantity, budget and destination.
5. Route bounded parallel searches through eligible authorized drivers; show successful, pending and unavailable suppliers separately.
6. Compare exact variants versus alternatives, quantities, MOQ, known costs and delivery evidence.
7. Help prepare a private supplier-specific order plan. No supplier message or cart write is needed merely to draft it.
8. If terms are missing, explain why an enquiry/quote is needed and draft a targeted request.
9. Before sending or performing a supplier write, show exact supplier, content, quantity, costs and personal fields to share. Record buyer approval of that action/version.
10. Refresh/review relevant terms. Material changes require renewed approval. Record submission, acknowledgement, response and acceptance separately.
11. Present supported product/cart/checkout handoff. Under the working boundary, the buyer pays the supplier. Handoff is not evidence of purchase.
12. Offer supported watches, revised plans and help. Alerts never authorize orders.

### 6.1 Purchase mode and quantity
Wholesale, retail and single-product requests are confirmed distinctions. Quantity is separate from mode. Wholesale prompts may include MOQ, increments, packs, tiers, eligibility, customization and lead time. Retail can include multiple units. Whether Single Product means one unit or one SKU remains open; this revision removes the earlier provisional automatic quantity-of-one mapping.

Never compare one box with one individual unit as equivalent. Contextual business pricing requires the appropriate authorized buyer/company context; it must not be reused for another buyer. Missing wholesale terms become unknown/quote-needed, not assumed retail terms. [E33]

### 6.2 Private planning and approval
Record exact supplier, item/variant, quantity/unit, known/unknown costs, destination, quote conditions and intended action. Multi-supplier grouping in one workspace is proposed; it does not imply a universal cart, payment or delivery. Separate supplier totals and approvals.

Approval binds recipient, payload, plan revision and shared information. Changed supplier, item, variant, quantity, destination, material cost or personal fields invalidates the affected approval. Enquiry consent is not cart or purchase consent. An uncertain submission requires reconciliation before retry, avoiding duplicate requests.

A delivery quotation may require a supplier-side cart/session. Explain that dependency and obtain appropriate approval before the supplier write or personal-data sharing; do not silently create carts while comparing. A private draft remains possible while delivery costs are unknown. [E32, E35]

### 6.3 Availability alerts
The intent to alert a buyer when a supplier becomes available is confirmed. Proposed triggers remain distinct: a newly connected matching supplier, stock, sufficient quantity, destination eligibility or an enquiry reply. Agree the actual trigger, channel, frequency and expiry before enabling it.

A watch saves requirements and scope with buyer choice; uses supported events/permitted polling; distinguishes notification failure from supplier unavailability; and allows pause/cancel. Supplier disconnection stops new checks as appropriate. No stock API alone proves event or notification support.

### 6.4 Exceptions and lifecycle
Proposed search states: draft, ready, searching, completed, partial, failed or cancelled. No-match is a successful search outcome, not a synonym for timeout. Private plan states remain separate from action and order states. Enquiries and carts track draft, approval, submission, acknowledgement and failed/uncertain outcomes.

If no suitable local/selected-country supplier is available, explain coverage and let the buyer choose another scope or supported watch. For unknown stock/delivery, conflicting quotes, changed destination or unsupported channels, hold affected claims/actions and show next choices. Do not silently substitute an email, supplier, country or cart action. The companion journey maps B1-B13 and S1-S10 and specifies further exception cases.

## 7 Recommended system architecture

Use a modular application with separate background workers initially. Keep clear internal boundaries so high-load components can be separated later. A large microservice deployment would add operational cost before workload evidence justifies it.

```mermaid
flowchart TD
 A[Buyer: language, location, Local or Foreign] --> B[Foreign: selected supplier country]
 A --> C[Structured need and private plan]
 B --> C
 C --> D[API router: eligible supplier registry]
 D --> E[Authorized supplier-specific drivers]
 E --> F[Normalized sourced offers and comparison]
 F --> G[Private order plan and buyer review]
 G --> H{Buyer approves specific action}
 H --> I[Supported enquiry, quote or cart action]
 I --> J[Supplier response or checkout handoff]
 F --> K[Buyer-enabled supported watch]
 K --> G
```

| Component | Responsibility |
|---|---|
| Buyer application | Location/country choice, language, comparison, private planning and review |
| Platform API and identity | Validated requests, sessions, permissions and request tracking |
| Search coordinator | Scope-constrained supplier selection, deadlines and partial results |
| Supplier directory | Independently sourced supplier/capability/branch metadata |
| Connector adapters | Translate supplier queries, filters, pagination and responses |
| Location service | Maps interaction, location resolution and permitted routing |
| Matching and comparison | Identity, variants, units, cost calculations and ranking |
| AI assistance | Intent interpretation, bounded query adaptation and explanations |
| Actions and handoff | Buyer approval, enquiries/carts, acknowledgement, referral and purchase evidence |
| Operations services | Acceptance, watches, supplier health, incidents and reconciliation |
| Data layer | Operational records, short-lived results, source evidence and audit logs |

Adapter and gateway-aggregation patterns are established approaches for translating and combining external services. They support this structure without requiring a particular cloud provider. [E9, E10]

Recommended infrastructure categories are managed relational storage, a queue/worker service, an optional short-lived cache, encrypted evidence storage, secret management, monitoring and a content-delivery layer for the interface. Relational records are the starting point; vector search is optional for supplier metadata or matching research, not an excuse to import catalogs.

## 8 Supplier connection design

### 8.1 Common standard and technology compatibility
Use a proposed versioned HTTPS/JSON contract and supplier-specific adapters. Reuse an authorized existing API first. Offer an approved platform app/plugin or custom server endpoint where needed and feasible. React/Angular are interface choices; Node.js is a runtime; record frontend, server, commerce system and hosting permissions separately. A browser widget may help display/onboarding but does not replace protected backend access.

The supplied report's abstract interface is useful: authenticate, translate query, search, normalize response and health check, extended with explicit capability discovery and separate write operations. No shared interface can create unsupported stock, pricing, quotation or checkout functions.

### 8.2 Connection families and research outcomes
| Family/candidate | Documented path | Important limitation |
|---|---|---|
| Shopify and WooCommerce | Product search; prior cart/variant mechanisms | Actual store access, buyer context and enabled features vary |
| BigCommerce | Storefront GraphQL and separate B2B quote functions | Server/browser token distinction; B2B setup and permissions required |
| eBay | Marketplace buyer Browse search | Marketplace/item location does not prove legal supplier country |
| Salla | Scoped merchant OAuth | Merchant-authorized access is not all-merchant buyer search |
| Lazada | Official indexed seller-authorization evidence only | Full page not readable; capabilities remain limited-confidence |
| Mercado Libre | Official item/search reference discovered | Reference body returned 403; access/support unresolved |
| Alibaba.com | Wholesale search access evidence incomplete | No unrestricted product/RFQ API assumed |
| Custom/legacy/no-API | Authorized adapter/endpoint assessment | No universal installer; no silent scraping fallback |

These are systems/candidates, not participating suppliers. Regional examples do not certify global coverage. The Global Connection Matrix records source-level limitations. [E31, E34, E36]

### 8.3 Supplier journey and acceptance
Supplier sequence: discover/register; provide business/branch/dispatch/delivery information; assess product-system access; grant permissions/configure; map capabilities; preview; pass checks; activate accepted scope; receive buyer-approved enquiries; respond/update; maintain/pause/disconnect.

The capability profile records identity, source-dated locations, technology/version, permissions, data fields, buyer context, rate limits, action support, watches, commercial arrangements and operational ownership. Keep evidence status separate from enablement: documented does not mean tested, and tested does not imply permanently active.

Twelve proposed acceptance gates cover search, variants, location routing, stock refresh, wholesale, delivery, enquiries/RFQ, cart/handoff, watches, attribution, operations and disconnection. No gate has been executed. Search can be accepted without optional writes if limitations are clear. Missing authority or unsafe data handling blocks activation; missing optional capability disables that capability.

Do not bypass supplier restrictions using proxy rotation/fingerprint spoofing as the default solution. Respect limits, back off and report unavailable coverage. UCP remains an interoperability option to investigate, not automatic search/attribution support. [E19]

## 9 Common API contract

The following is a proposed functional contract. Names, authentication and detailed schemas require later interface review. [E11]

| Operation | Required context | Result and constraint |
|---|---|---|
| Capabilities/health | Connection, version and permitted scopes | Functions, filters, limits and operational status |
| Search | Description/IDs, hard constraints, mode, quantity/unit, Local/Foreign, search location, selected foreign supplier country, destination area, language and pagination | Sourced offers; per-supplier coverage/errors; unsupported filters disclosed |
| Offer refresh | Supplier/variant, quantity and authorized buyer context | Current price/stock with uncertainty and timestamp |
| Delivery quote | Exact items/quantity, necessary destination and approved cart/session context when needed | Eligibility/method/cost/exclusions/expiry; unknown charges preserved |
| Enquiry/RFQ | Exact supplier and buyer-approved version/content/shared fields | Submission/acknowledgement/reply states, not order acceptance |
| Cart/handoff | Approved supplier action, item/variant/quantity/destination | Validated link/cart outcome; not payment evidence |
| Watch/event | Buyer-enabled supported trigger and scope | Condition/status/notification evidence; never order consent |
| Purchase/attribution event | Authorized supplier evidence and referral agreement | Verified event/qualification state, not inferred conversion |

Keep display language, query language and supplier-request language distinct. Supplier legal/business country, dispatch and product origin must not be conflated. Record unit/pack, minimums, increments, pricing tiers, currency/tax basis, eligibility and quote conditions when supplied.

Offer source URL and retrieval time are required for explanation. Preserve identifiers, variant/condition and original relevant text. Unknown costs are not zero; similarity is not proof of identical products. Outcome envelope separates success, partial, no-match, timeout, unauthorized, rate-limit, unsupported, invalid request and malformed supplier response. One failed supplier cannot erase successful results.

## 10 Location and language design

### 10.1 Buyer location and delivery
Confirmed: automatic buyer location identification, editable delivery and collected seller locations for matching. Proposed handling offers appropriate permission, displays the detected area and supports manual entry/correction. Detection is not a verified postal delivery address. Request/share precise information only for the relevant purpose.

Maintain detected buyer location, selected local search area and delivery destination separately. If delivery differs, propose an explicit choice between searching near the buyer and near delivery; final default is open. “Same location” still needs a city/area/radius definition. Do not replace it with same country alone.

Google Maps supports selected location functions, with separate independent supplier IDs and provenance. Place discovery/proximity does not establish stock, seller participation or shipping. Maps source/content restrictions remain distinct from independently supplied supplier addresses. [E5-E7]

### 10.2 Local and Foreign routing
Local: match suppliers/business branches in the buyer's confirmed search location under the eventual local boundary rule.
Foreign: buyer chooses the supplier country; search eligible connected suppliers based there. Do not search every foreign country by default.

Seller country is not manufacturing origin or dispatch country. Display local dispatch by a foreign seller and overseas dispatch by a local seller explicitly; branch/subsidiary treatment needs evidence and a finalized policy. A marketplace domain, language, currency or item location alone does not prove supplier country. Unverified classification cannot be silently presented as a strict location match. [E36]

These confirmed rules supersede the old provisional same-delivery-country Local rule. Website technology never determines local/foreign placement. No first launch country is required for the architecture; actual transactions still require regional eligibility evidence.

### 10.3 Buyer language
Keep a persistent language selector independent of country, currency and scope. Supported languages are not yet selected. Do not assume English/Arabic or infer language from location. Preserve original identifiers/numbers/units and label translated supplier content. Review interface wording, right-to-left layouts, mixed scripts and accessibility as needed. [E18]

### 10.4 Delivery, wholesale and communication
Retrieve destination-specific delivery evidence; do not promise availability from seller location alone. Shopify delivery groups and WooCommerce cart mechanisms depend on destination/cart context. Preserve freight/tax/fee exclusions and expiry. Duties/VAT examples are not universally accurate landed-cost formulas. [E32, E35]

Shopify B2B prices/quantity rules require supported merchant setup and authorized buyer/company context. BigCommerce documents quote requests and messages through B2B functions; actual merchant configuration and permissions remain unverified. [E33, E34]

Send a supplier enquiry only when relevant terms/acceptance are missing or required: stock/quantity, MOQ/packs, customization, delivery, warranty, returns or cross-border charges. Draft targeted questions, show recipient/channel/data and obtain buyer approval. Clear sufficient API evidence may allow direct buyer-reviewed handoff without an enquiry.

Record quote conditions, buyer/company context, units, currency, expiry and destination. “Sent” is not read/accepted. Changed responses return to buyer review. If applicable, explain agreed Incoterms/version/named place without assuming duties are paid or that the rule settles every contractual term. [E26]

## 11 Product matching and ranking

Use reliable identifiers first, then manufacturer/model and category-specific variant rules. GTIN provides a standardized identity signal; it does not establish offer condition, seller authenticity or warranty equivalence. [E8]

Recommended categories are same product and variant; related variant; substitute; and insufficient evidence. A different storage size, regional version, pack quantity or refurbished condition must not silently become an identical offer.

Normalize units and quantities before comparing price. Preserve the supplier's original currency. If conversion is added, record rate source/time and show the conversion as indicative. Compare full known cost while making missing shipping/tax information visible.

Ranking should first honor hard constraints and destination eligibility, then product fit, reliable cost and buyer preferences. Commercial eligibility or commission must not secretly override the stated ranking policy. Sponsored results need clear labelling and a separate disclosure decision.

AI explanations should cite the retrieved facts supporting them. Rules for exact identifiers, arithmetic, currency precision, hard exclusions and delivery eligibility should remain inspectable. Ambiguous matches should be presented as uncertain rather than forced into one product group.

## 12 AI responsibilities and limits

AI is useful for turning ordinary language into structured intent, identifying ambiguities, adapting queries and explaining differences. It should not invent supplier stock, price, warranty, delivery promises or unreturned specifications.

The system should use a narrow set of permitted operations, validate outputs and limit external calls. Supplier descriptions and API text are untrusted data. Instructions embedded in those fields must not control the assistant or tool permissions.

Choose a model/service later using representative queries, language quality, latency, privacy requirements and cost per successful task. This report does not select an AI provider or quote a model price. Token/call budgets are planning controls; uncapped conversation history and repeated full-result analysis can raise costs.

Keep prices, identifiers, buyer addresses and account secrets out of model prompts unless needed and permitted. Use deterministic processing for straightforward operations and AI where it materially improves the buyer's task.

## 13 Data structure and retention

| Record | Purpose and boundaries |
|---|---|
| Supplier/branch/location evidence | Business identity, seller country, dispatch, coverage and source/verification status |
| Connection/capability/acceptance | Version, scopes, owner, evidence status and separately approved enablement scope |
| Buyer/search requirement | Language, mode, quantity/unit, search scope/country, location and destination versions |
| Supplier attempt/offer snapshot | Per-supplier outcome, pagination, source time, exact variant and known/unknown terms |
| Comparison/private order plan | Matching reasons, supplier-specific draft lines and cost uncertainty |
| Approval/action/acknowledgement | Exact recipient/payload/plan version, buyer choice, submission and reconciliation |
| Quotation | Buyer/company context, price basis, destination, terms, expiry and source |
| Cart/handoff/purchase event | Supported transition, validated URL and separately evidenced purchase |
| Watch/notification | Chosen trigger, scope, expiry, status and delivery outcome |
| Attribution/complaint/incident | Agreement evidence, reconciliation and operational ownership |
| Audit/research revision | Decision provenance and changed requirements without credentials |

Avoid full catalog replication under the working boundary. Short-lived offers, approval records and evidence still require storage and policy; “no catalog” is not “zero storage”. Do not place credentials in research files or unnecessary exact addresses in monitoring/model prompts.

Retention duration, location precision, deletion, fraud/accounting evidence and content licensing remain decisions requiring appropriate review. Keep protected business pricing partitioned by buyer/company. Supplier disconnection stops new access and watches as appropriate while records follow the agreed retention policy.

## 14 Security and reliability

The API-heavy structure has normal, documented security needs. OWASP highlights authorization, resource consumption, server-side request forgery and unsafe consumption of external APIs among its API risks. [E17]

Required design controls include tenant-aware permissions, server-side secrets, endpoint/domain validation, restricted outbound access, input/output validation, signed event verification, request budgets and rate limits. Validate redirects and resolved addresses so a supplier-provided URL cannot reach private infrastructure. Sanitize supplier HTML and isolate tenant records.

Operational reliability should use bounded concurrency, timeouts, backoff/jitter for safe transient retries and circuit breakers for repeatedly failing suppliers. These are established patterns. [E12, E13]

Recommended provisional targets for a limited pilot are first useful results within 3 seconds at the 95th percentile, initial comparison within 8 seconds with partial coverage allowed, and platform availability of 99.5% monthly excluding declared maintenance. These are planning targets, not measured performance or supplier service guarantees.

Supplier latency must be measured separately from platform latency. Monitor unknown-field rates, stale offers, matching errors, connector failures, localization errors, cost per useful search and verified purchase discrepancies. Set a maximum supplier/request budget and show partial outcomes rather than wait indefinitely.

Backups, restore exercises, incident ownership, credential revocation, connector rollback and an operations runbook are needed before live launch. Proposed pilot recovery objectives are a 24-hour recovery-point objective and 8-hour recovery-time objective, to be tightened if the business requires them.

## 15 Checkout attribution and supplier accountability

Supplier-hosted checkout is supported by established commerce interfaces, including Shopify cart checkout URLs. WooCommerce also exposes cart and shipping functions. The exact handoff is connector-specific. [E2, E4]

A product-link referral is simpler than a prepared cart but may lose variant/quantity context. A prepared cart can improve continuity but adds session and mutation handling. Neither should place an order or make payment automatically under the working boundary.

Commission feasibility requires more than a redirect. Recommended attribution records are a referral ID, supplier agreement, qualifying event definition, permitted attribution window, order/referral linkage, exclusions and returns/cancellation treatment. A supplier webhook or approved server-to-server report can provide evidence where supported. Browser cookies alone can miss conversions.

Shopify documents event delivery verification and duplicate handling. Apply the same principle to every connector: validate events, process them idempotently and reconcile missing or conflicting records. [E16] Order-created and order-paid are different states; commission qualification must follow the actual agreement.

For complaints, the platform should collect the case, route it to the supplier, record acknowledgement and monitor a defined response deadline. The supplier remains responsible for its product, delivery and refund execution under the proposed boundary. The platform may suspend referrals and escalate repeated misconduct. Any legal action requires evidence and jurisdiction-specific advice, not an automatic action by AI.

## 16 Legal and contractual feasibility

Global scope does not select an operating entity or settle the obligations of actual transactions. Company registration, applicable jurisdictions and transaction-specific activities require review. No legal clearance or licensing exemption is asserted.

A jurisdiction-specific review should classify the platform's actual role and cover consumer information, advertising and affiliate disclosure, privacy and cross-border data transfers, supplier content/IP rights, Maps licensing, merchant API terms, complaint handling, tax treatment of commission income and data retention. If payment handling, regulated products or resale is introduced, reassess the applicable obligations.

The supplier agreement should address authorization, supported interfaces and request limits; content use and translation; accuracy and updates; service/complaint responsibilities; attribution and commission; cancellations/refunds; suspension/termination; security incidents; and dispute resolution. The buyer terms should explain coverage, estimated costs, external checkout and support limits without attempting to remove obligations that law imposes.

These are proposed review workstreams rather than claims about any country's law. The business must select where it operates before counsel can answer the relevant questions concretely.

## 17 Business model and acquisition

Recommended primary model for validation is commission on qualifying attributable purchases, paid by participating suppliers. Optional later models include a supplier subscription for operations/reporting and clearly labelled sponsored placement. Buyer subscriptions may suit specialized procurement but should not be assumed to work for general shopping.

| Revenue option | Benefit | Dependency or tradeoff |
|---|---|---|
| Purchase commission | Ties income to supplier outcome | Attribution, margin and settlement agreements |
| Supplier subscription | Recurring revenue | Demonstrable supplier value beyond referrals |
| Sponsored placement | Additional monetization | Disclosure and ranking trust |
| Buyer premium service | Possible recurring income | Clear recurring benefit and willingness to pay |
| Referral fee | Simple event-based pricing | Event quality and supplier acceptance |

Validate incremental supplier value rather than promise sales. A fee that is sustainable for one category may be unacceptable in another. Select categories using both buyer need and supplier economics.

Recommended early acquisition is supplier co-marketing, local partnerships, focused comparison content and referral loops. Paid acquisition should be capped until contribution and repeat use are measured. Tracking website visits without measuring useful searches and verified purchases would give an incomplete view of performance.

### 17.1 Advertising the app to buyers and suppliers

Confirmed direction: app advertising should address both buyers and suppliers. Campaigns and demonstrations should show the role and benefit of each audience in the same shopping platform.

| Audience | Proposed advertising message | Proposed action |
|---|---|---|
| Buyer | Find suitable products from connected suppliers, compare offers near your destination and shop in your chosen language | Search for a product or join the buyer pilot |
| Supplier | Connect your supported store search API and make your offers discoverable to relevant buyers | Apply to connect a store or join the supplier pilot |
| Combined introduction | Show a buyer making a request, connected suppliers returning offers, the buyer comparing and proceeding to the chosen supplier | Choose “I am a buyer” or “I am a supplier” |

The two-audience direction is confirmed; exact wording, channels, creative assets and campaign budgets are proposed and unselected. Advertising should reflect actual coverage and supported connections. Do not promise guaranteed sales, universal supplier access, the lowest price or unsupported languages.

Recommended campaign structure uses one shared platform introduction with separate buyer and supplier landing journeys. A buyer needs an understandable shopping example and immediate access to search; a supplier needs integration requirements, participation terms and a connection enquiry. These are distinct conversion goals.

Sequence supplier recruitment and buyer promotion by location/category so advertisements lead buyers to useful live coverage. A supplier interest form can collect potential participants before a location is fully available, while buyer promotions should accurately state availability.

Measure buyer advertising from campaign visit to useful search, handoff, verified purchase and repeat use. Measure supplier advertising from enquiry to eligible supplier, permitted connection, active offers and attributable sales. Track cost per acquired buyer and cost per activated supplier separately, then assess both against contribution and support cost.

Acquisition spending is not included in the operating scenarios in section 18. A later campaign plan must add buyer media/creative costs, supplier recruitment costs and relevant staff time without double-counting expenses already budgeted for onboarding. The user has authorized documentation of this strategy, not the purchase or publication of advertisements.

## 18 Financial feasibility and assumptions

The following historical figures have not been re-estimated for consolidated scope, including expanded order/quote/watch operations and global supplier support. They are **illustrative planning assumptions in USD**, not supplier quotations, verified salary rates, forecasts or an approved budget. Actual costs depend on geography, staffing, service selection and workload. Taxes, financing, depreciation, customer acquisition and working-capital effects are excluded from the operating scenarios unless explicitly added.

### 18.1 Development and pilot preparation budget

| Planning item | Assumption | Amount |
|---|---|---:|
| Core delivery team | 4 people × 5 months × USD 8,000 loaded monthly cost | 160,000 |
| Product/design and localization support | Planning allowance | 15,000 |
| Security, legal and supplier agreement review | Planning allowance | 15,000 |
| Tools, staging infrastructure and integration expenses | Planning allowance | 5,000 |
| Supplier onboarding and pilot setup | Planning allowance | 10,000 |
| Subtotal | Before contingency | 205,000 |
| Contingency | 20% of subtotal | 41,000 |
| Illustrative preparation envelope | Subtotal plus contingency | 246,000 |

This is one staffing-based scenario, not a minimum or maximum build quote. It excludes a worldwide launch, native mobile apps, large custom-connector backlogs, major marketing and inventory/payment operations. Fractional support allowances must not be double-counted in the core team.

### 18.2 Unit economics

Define S as monthly shopping searches, p as completed supplier purchases per search before attribution loss, A as average eligible order value, r as commission rate, a as successfully attributable share, n as net qualifying share after exclusions/returns, v as variable platform cost per search, and F as monthly fixed operating cost.

Commission revenue = S × p × A × r × a × n.

Search contribution = commission revenue minus S × v.

Operating result before acquisition, tax and financing = search contribution minus F.

The net qualifying factor models commission eligibility, not platform refund payments. Search-to-purchase conversion must be measured over a defined journey window so repeat searches do not accidentally inflate the purchase count.

### 18.3 Monthly scenarios at 100,000 searches

| Assumption or result | Conservative | Base case | Upside |
|---|---:|---:|---:|
| Completed purchase conversion p | 1% | 2% | 4% |
| Average eligible order A | 100 | 150 | 250 |
| Commission rate r | 3% | 4% | 6% |
| Attribution a | 60% | 80% | 90% |
| Net qualifying share n | 85% | 90% | 95% |
| Variable cost per search v | 0.08 | 0.04 | 0.03 |
| Fixed monthly operating cost F | 35,000 | 35,000 | 35,000 |
| Net commission revenue | 1,530 | 8,640 | 51,300 |
| Variable platform costs | 8,000 | 4,000 | 3,000 |
| Search contribution | -6,470 | 4,640 | 48,300 |
| Operating result before excluded costs | -41,470 | -30,360 | 13,300 |

The illustrative base case is loss-making at 100,000 searches. A high-level technical feasibility conclusion must not be confused with evidence of financial viability.

Under constant assumptions, contribution per search is -0.0647, 0.0464 and 0.483 respectively. Fixed-cost operating break-even is unavailable in the conservative case; approximately 754,311 monthly searches in the base case and 72,464 in the upside case. These are algebraic thresholds, not traffic forecasts. Step changes in staffing, API tiers, conversion or supplier costs change them.

For the base case, 10 searches by one buyer produce only USD 0.464 contribution before acquisition and fixed costs. Paying USD 5 to acquire that buyer would require materially more repeat use, improved economics or additional revenue. That is a sensitivity example, not a customer lifetime value estimate.

The USD 35,000 fixed-cost assumption can be represented as USD 32,000 personnel, USD 1,000 base infrastructure, USD 1,000 administration/tools and USD 1,000 additional supplier support per month. These are budgeting placeholders; variable usage is counted separately. The model does not assume this staffing remains sufficient at break-even traffic.

### 18.4 Location service cost example

The archived Google global pay-as-you-go pricing example, checked on 8 November 2026, lists Nearby Search Pro at USD 32 per 1,000 billable events in the first paid band with 5,000 free monthly events; Place Details Pro at USD 17 with 5,000 free; and Compute Route Matrix Essentials at USD 5 with 10,000 free. Selected fields, features and regional/account terms can change the applicable SKU. [E20]

Illustrative monthly usage for 100,000 platform searches: 10,000 Nearby Search Pro events cost USD 160 after the assumed available free cap; 20,000 Place Details Pro events cost USD 255; and 20,000 Essentials matrix elements cost USD 50. The subtotal is USD 465, or USD 0.00465 per platform search. This is not a full Maps bill: autocomplete, map loads, geocoding, additional fields and other account usage are excluded. Matrix elements are origin-destination pairs, not simply request counts.

The example assumes 0.1 nearby-search events, 0.2 details events and 0.2 route elements per platform search. Those are workload choices, not permission to cache restricted content. Querying already-connected suppliers using independent metadata can reduce unnecessary discovery; actual Maps use must still follow its terms.

### 18.5 Funding and cash flow

An illustrative envelope of USD 246,000 preparation plus six months at the base operating loss of USD 30,360 equals USD 428,160 before acquisition, taxes, financing and delayed commission collection. It assumes no overlap between the preparation period and those six operating months, and assumes the base volume immediately; a real monthly cash-flow plan must model ramp-up and supplier settlement delays.

Do not commit that amount on this analysis alone. Obtain delivery quotes, negotiate commissions, measure attribution and run a costed pilot. Faster commission collection and lower operating cost help cash flow; accounting revenue is not the same as cash received.

## 19 Organization and operational structure

The project owner should own product scope, pricing, launch decisions and risk acceptance. A product/operations lead coordinates supplier and buyer needs. A technical lead owns architecture, data boundaries and connector quality. Supplier operations owns onboarding, contract status and complaints. Finance owns commission reconciliation and receivables.

The illustrative four-person core delivery team can comprise a technical lead/backend engineer, connector/backend engineer, frontend engineer and quality/data/operations engineer. Product design, localization, legal and security support are fractional roles in the budget. Actual staffing must be quoted and assigned; one person should not be assumed to supply every specialist skill.

Maintain a responsibility matrix for product claims, supplier activation, incident handling, privacy requests, translation corrections, commission disputes and vendor outages. A supplier should have a named operational contact before it is treated as commercially ready.

## 20 Delivery roadmap and project gates

The earlier 20-week plan is retained only as an **unrevised historical planning scenario**, not a current estimate for the consolidated global requirements. No country/category must be chosen to continue global architecture documentation. Example destinations, supplier systems and categories can be selected for validation without restricting the design.

| Gate | Required evidence | Decision |
|---|---|---|
| Scope/operating boundary | Resolve key journey choices, payment/catalog role, privacy and applicable operating entity | Approve documented scope or revise |
| Supplier access | Actual permitted interfaces, seller location and data/action capabilities | Choose supported connection scope |
| Detailed design | Common contract, mapping, approval/data-sharing and supplier onboarding | Review before implementation |
| Authorized pilot | Agreed team, quoted costs, representative cases and C01-C12 checks | Explicitly authorize or defer |
| Measured feasibility | Useful coverage, accuracy, buyer effort, attribution and full costs | Go/revise/stop on evidence |
| Release readiness | Applicable legal/service permissions, security, operations and support | Explicit production decision |

No calendar duration is committed. Re-estimate staffing and delivery after confirmed supplier access, capability gaps, permissions and specialist needs. Dependencies include B2B buyer context, delivery cart writes, quote/reply support, watches, supplier maintenance and actual commercial terms. The current task executes none of those implementation activities.

## 21 Validation and success measures

| Area | Proposed evidence | Decision use |
|---|---|---|
| Demand | Observed shopping tasks and buyer interviews | Confirm meaningful benefit |
| Coverage | Representative queries with independently checked relevant suppliers | Assess useful local comparison |
| Matching | Labelled identical/variant/substitute examples | Detect misleading comparisons |
| Freshness | Deliberate price/stock changes before handoff | Verify refresh and buyer explanation |
| Delivery | Destination-specific quote checks | Avoid unsupported delivery claims |
| Language | Buyer-selected languages, mixed scripts and checkout mismatch tasks | Confirm comprehension and preserved intent |
| Reliability | Slow, failing and rate-limited supplier scenarios | Confirm usable partial results |
| Attribution | Confirmed purchases, duplicates, cancellations and missing events | Validate commission evidence |
| Cost | Provider usage by search/session and successful journey | Establish contribution |
| Security | Access isolation, endpoint validation and third-party data review | Reduce normal API risks |
| Operations | Supplier incident and complaint exercises | Confirm ownership and response |

Recommended pilot quality gates are zero known critical security issues at release, no critical false product-equivalence errors in the reviewed acceptance set, and explicit unknown handling for missing delivery/cost fields. A finite acceptance set does not prove zero errors in production.

Set broader matching, latency and cost targets after the first representative samples. Report sample size, category, language, supplier family and failures with every metric. Do not present a hypothetical response time as a benchmark.

## 22 Risk register and established responses

| Risk | Impact | Existing response | Owner or dependency |
|---|---|---|---|
| Thin local supplier coverage | Comparisons lack value | Focused supplier recruitment and declared coverage | Supplier operations |
| Incorrect variants or units | Misleading purchase advice | Identifier/attribute rules and reviewable evidence | Matching lead |
| Attribution loss | Revenue below assumptions | Supported event/report integration and reconciliation | Supplier and finance |
| Supplier interface changes | Broken searches | Versioned adapters and connection monitoring | Technical lead |
| Stale or missing delivery cost | Buyer disappointment | Quote/refresh and explicit unknown values | Supplier connector |
| Translation distortion | Wrong product understanding | Original text and protected identifiers | Localization lead |
| Maps content misuse | Contract/data risk | Source-aware handling and permitted usage | Data lead and review |
| Prompt injection or unsafe endpoint | Data or action exposure | Untrusted-data boundaries and outbound validation | Security lead |
| Acquisition costs exceed contribution | Cash loss | Capped experiments and cohort economics | Product/finance |
| Commission harms ranking trust | Buyer churn | Published ranking and sponsorship disclosure | Product owner |
| Supplier misconduct | Complaints and reputational loss | Evidence, suspension and defined escalation | Supplier operations |
| Jurisdiction mismatch | Launch delay or obligations | Activity-specific review before launch | Product owner/advisers |

These are normal engineering and operating risks with established mitigation approaches. The review has not established a need for a novel technical invention. It also has not established that mitigation has already been implemented.

## 23 Decisions required before committing implementation funds

Resolve the local area boundary and search anchor when delivery differs; Single Product meaning; account/sign-in points; watch triggers/channels; language support; retention/precision; and optional multi-supplier plan grouping. Confirm historical no-catalog, supplier-payment and support boundaries.

Before real operations, establish entity/operating jurisdictions and transaction-specific permissions, participating suppliers, accepted capabilities, commercial/ranking policy and attribution. Global scope is confirmed; an exclusive initial buyer country is not required for further design work.

Obtain revised delivery/operating estimates, full acquisition/support costs, a measurable pilot plan and explicit implementation authorization. Do not interpret the existence of a roadmap or acceptance checklist as a completed test or approval.

## 24 Final recommendation

Continue the global multi-supplier API driver design with capability-specific evidence and representative cases. The strongest documented paths cover store search/variants, contextual delivery and B2B quote mechanisms. Important gaps remain actual supplier permission, geography accuracy, wholesale context, destination coverage, alerts, attribution and maintenance.

Architectural differentiation should be assessed separately from overlapping comparison/referral features. No uniqueness claim or competitor-internal architecture assumption is supported. Test practical buyer outcomes against existing services and manual supplier shopping.

Do not commit to broad production or use historical budgets as current quotes. A later authorized pilot should demonstrate useful coverage, accurate reviewable plans, controlled outgoing actions, attributable revenue and credible cost economics. Technical feasibility is plausible; supplier readiness and the commercial case are not yet proven.

## 25 Sources and requirement traceability

Sources E1-E20 were checked on 8 November 2026; E22-E29 and new E31-E38 were checked on 9 November 2026. No fresh external browsing was performed during this consolidation; source dates remain the dates of earlier research. Publisher claims about their products are evidence of documented capability, not independent validation of our platform. Exact versions apply where stated; living pages and pricing should be rechecked before procurement.

| Ref | Source | Use in this report |
|---|---|---|
| E1 | [Shopify Storefront search](https://shopify.dev/docs/api/storefront/latest/queries/search), displayed version 2026-10 | Supplier search |
| E2 | [Shopify cart management](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage) | Supplier checkout handoff |
| E3 | [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products) | Search and variants |
| E4 | [WooCommerce Store API](https://developer.woocommerce.com/docs/apis/store-api/) | Public commerce/cart interfaces |
| E5 | [Google Nearby Search](https://developers.google.com/maps/documentation/places/web-service/nearby-search) | Location discovery |
| E6 | [Google Place IDs](https://developers.google.com/maps/documentation/places/web-service/place-id) | Place identity lifecycle |
| E7 | [Google Places policies](https://developers.google.com/maps/documentation/places/web-service/policies) | Content use and storage |
| E8 | [GS1 GTIN Management Standard](https://ref.gs1.org/standards/gtin-management/), release 1.1 | Product identification |
| E9 | [Microsoft adapter pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer) | API translation |
| E10 | [Microsoft gateway aggregation](https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation) | Supplier request aggregation |
| E11 | [OpenAPI specification guide](https://learn.openapis.org/specification/) | Interface documentation |
| E12 | [Microsoft circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker) | Reliability |
| E13 | [AWS timeouts and retries](https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/) | Retry controls |
| E14 | [Google Universal Cart announcement](https://blog.google/products-and-platforms/products/shopping/google-shopping-cart/), 19 May 2026 | Competitive context |
| E15 | [Amazon shopping assistant update](https://www.aboutamazon.com/news/retail/amazon-rufus-ai-assistant-personalized-shopping-features) | Competitive context and current naming |
| E16 | [Shopify webhooks](https://shopify.dev/docs/apps/build/webhooks) | Event verification and attribution design |
| E17 | [OWASP API Security Top 10](https://api-security.owasp.org/editions/2023/en/0x11-t10/), 2023 edition | API risk baseline |
| E18 | [W3C WCAG 2.2](https://www.w3.org/TR/WCAG22/) and [language guidance](https://www.w3.org/WAI/WCAG22/Understanding/language-of-page.html) | Accessibility and language |
| E19 | [UCP official specification](https://ucp.dev/specification/overview/) | Optional interoperability direction |
| E20 | [Google Maps global pricing](https://developers.google.com/maps/billing-and-pricing/pricing) | Published location-service pricing example |
| E21 | Living master research register and current chat instructions | Project requirements and provenance |
| E22 | [Shopify inventory-related events](https://shopify.dev/docs/apps/build/events/migrate-from-webhooks), checked 9 November 2026 | Supplier change detection |
| E23 | [WooCommerce webhooks](https://developer.woocommerce.com/docs/apis/rest-api/v3/webhooks/), checked 9 November 2026 | Product-update events |
| E24 | [Alibaba RFQ workflow](https://seller.alibaba.com/businessblogs/alibaba-rfq-how-buyers-post-requests-and-sellers-respond-px002drbj), checked 9 November 2026 | Structured sourcing needs |
| E25 | [Google Trends FAQ](https://support.google.com/trends/answer/4365533?hl=en), checked 9 November 2026 | Search-interest measurement limitations |
| E26 | [International Trade Administration Incoterms guidance](https://www.trade.gov/know-your-incoterms), checked 9 November 2026 | Shipping responsibility concepts |
| E27 | [Honey commission model](https://help.joinhoney.com/article/30-how-does-honey-work), [comparison](https://help.joinhoney.com/article/355-honeys-real-deal-comparison), [Droplist](https://help.joinhoney.com/article/79-what-is-droplist) | Named competitor features and revenue |
| E28 | [Capital One Shopping guide](https://www.capitalone.com/learn-grow/money-management/capital-one-shopping/) and [U.S. terms](https://capitaloneshopping.com/our-terms/terms-of-service) | Comparison, commissions and restrictions |
| E29 | [Google free listings](https://support.google.com/merchants/answer/13889434?hl=en) and [Shopping ads](https://support.google.com/google-ads/answer/2454022?hl=en) | Distinct free/paid referral mechanisms |
| E30 | Companion Competitive Review v1.0, source register C01-C23 | Twelve-service evidence audit and limitations |
| E31 | Global Supplier Connection Evidence Matrix v1.0, sources S1-S7, 9 November 2026 | Direct store, marketplace buyer and merchant-management driver distinctions; limited/unreadable sources recorded |
| E32 | [Shopify CartDeliveryGroup](https://shopify.dev/docs/api/storefront/latest/objects/cartdeliverygroup), checked 9 November 2026 | Destination/cart-context delivery options |
| E33 | [Shopify headless B2B](https://shopify.dev/docs/storefronts/headless/bring-your-own-stack/b2b) and [quantity pricing](https://help.shopify.com/en/manual/b2b/catalogs/quantity-pricing), checked 9 November 2026 | Authorized buyer/company context and quantity terms |
| E34 | [BigCommerce B2B Quotes](https://docs.bigcommerce.com/developer/api-reference/rest/b2b/storefront/request-for-quote), checked 9 November 2026 | Buyer RFQ, quote messages and supported progression |
| E35 | [WooCommerce Cart API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/cart/), checked 9 November 2026 | Session, destination, rates and protected cart operations |
| E36 | [eBay item-location policy](https://www.ebay.com/help/policies/listing-policies/item-location-policy?id=4244), checked 9 November 2026 | Item shipping location distinct from supplier business-country evidence |
| E37 | [BigCommerce GraphQL overview](https://docs.bigcommerce.com/developer/docs/storefront/guides/graphql-storefront-api/overview), checked 9 November 2026 | Product queries and server/browser access distinction |
| E38 | [Salla authorization](https://docs.salla.dev/421118m0) and [eBay Browse](https://developer.ebay.com/develop/api/buy/browse_api), checked 9 November 2026 | Contrasting merchant-authorized and buyer-search routes |
| E39 | Architectural Review v1.0; Connection Standard v0.4; Onboarding Plan v1.3; Journey v1.0; Journey-to-API Matrix v1.0; Location/Delivery/Wholesale Review v1.0; Acceptance Standard v1.0 | Companion design and evidence details through STG-034; not live verification |


Requirement mapping: REQ-002 informs sections 5–10; REQ-003 informs supplier address provenance; REQ-004/005 inform documentation control; REQ-012 informs sections 7–9; REQ-013 informs section 10; REQ-014 informs sections 5/6/10. REQ-006–011 remain reported historical boundaries with source limitations preserved. The proposed detailed design from register versions 0.5/0.6 is developed here as recommendations, not silently promoted to confirmed requirements.

Report revisions: v1.0 baseline; v1.1-v1.8 audience, scope, purchase modes, approvals/alerts, demand, supplier communication and competition updates. Version 1.9 consolidates STG-023-STG-034: global scope, automatic/editable location, buyer-selected foreign supplier country, multi-supplier drivers, technology compatibility, full journeys, evidence matrices and C01-C12 acceptance gates. Full decisions are indexed through master register v0.28; consolidation is logged in the next register revision. Historical financial examples and schedule are not re-estimated or approved.

## Appendix A Pilot readiness checklist

- Confirm operating role and representative regional/category/language validation cases without restricting global scope.
- Obtain participating supplier access and documented supported operations.
- Resolve local area/delivery-anchor behavior and Single Product meaning.
- Approve common contract, variant rules, retention and language behavior.
- Record capability profiles and C01-C12 acceptance outcomes per supplier/context.
- Validate enquiry, cart-write, quote and watch approval dependencies.
- Establish delivery quote and checkout handoff behavior per connector.
- Demonstrate reliable purchase attribution where commission is charged.
- Review the selected jurisdiction and source/service permissions.
- Cost a representative workload and compare revenue against full operating cost.
- Assign incident, complaint and supplier support owners.
- Review pilot acceptance evidence and record an explicit go/revise/stop decision.

## Appendix B Terms used

A connector translates our contract to one supplier system. An offer is a supplier-specific price/availability proposition for a product and variant. A product identity is not the same as an offer identity. Attribution is evidence linking a qualifying purchase to a platform referral. Contribution is revenue less directly variable cost; it is not profit. A Maps place is not automatically a participating supplier. Universal describes the extensible ambition, not a guarantee of exhaustive coverage.
