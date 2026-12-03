# Journey-to-API Capability and Evidence Matrix
Version 1.0 | 9 November 2026 | STG-031 | Documentation and desk research only

## Purpose and evidence labels
Map the [Buyer and Supplier Journey](Buyer-and-Supplier-Journey.md) to platform responsibilities, supplier capabilities, data and approval rules. This is a design traceability document, not proof of an operational integration. Global scope, buyer-selected foreign supplier country and local location matching remain intact.

Evidence labels: R = confirmed requirement in the research register; P = proposed design; D = documented platform mechanism; U = supplier-specific access/behavior unverified; T = tested integration. No row has T status. D never implies all stores support a feature or authorize our access.

Sources E1–E4 below were read on 9 November 2026. Other capabilities remain proposals or previously documented evidence, explicitly distinguished. Platform-managed steps need not be supplier API operations.

## Buyer journey mapping
| Journey | Platform responsibility | Supplier capability/data | Approval and evidence |
|---|---|---|---|
| B1 Entry/language | Language choice and interface preferences | Preserve original supplier wording where translated | R/P; translation quality not tested |
| B2 Location | Detection, correction and editable destination | No supplier access needed for detection; later match seller/branch records | R/P; location mechanism not newly verified |
| B3 Local/Foreign | Confirm local area or ask foreign supplier country; filter registry | Seller location/country, branch, dispatch and delivery coverage | R/P/U; location precision still open |
| B4 Purchase mode | Capture mode, quantity and unit separately | MOQ, increments, pack basis, price tiers where supported | R/D/U; E2 has quantity-related fields, actual configuration unverified |
| B5 Describe need | Clarify specifications without inventing attributes | Supported filters, identifiers and categories | R/P/U; AI extraction not validated |
| B6 Review requirement | Show scope/country, destination, mode, quantity and constraints | Declare unsupported filters before relying on them | P/U; search review is not write approval |
| B7 Search | Bounded parallel routing, pagination and partial coverage | Authorized searchable product endpoint | R/D/U; E1 and E3 document search mechanisms |
| B8 Compare | Normalize units/variants, distinguish exact matches and alternatives | IDs, variants, currency, stock, quantity terms, cost components | P/D/U; E2/E3 provide relevant product fields, not complete landed-cost assurance |
| B9 Order plan | Keep private supplier-specific drafts and cost uncertainty | Selected offer and optional refresh | R/P/U; no write required to draft |
| B10 Missing terms | Prepare targeted enquiry when required | Approved enquiry/RFQ channel and quote support | R/P/U; E1–E4 do not establish a universal RFQ endpoint |
| B11 Approve | Record recipient, contents, quantity, costs and shared data | Separate permitted write action | R/P/U; material changes invalidate affected approval |
| B12 Reply/handoff | Separate submission, acknowledgement, reply and checkout | Enquiry response mechanism or cart/link support | D/U for E4 cart/handoff; buyer approval required before cart write; no purchase inferred |
| B13 Follow-up | Supported watch/help/preferences | Stock refresh/event, delivery eligibility or reply status as relevant | R/P/U; public product API alone does not prove event/notification support |

## Supplier journey mapping
| Journey | Platform/connector responsibility | Evidence needed before activation |
|---|---|---|
| S1 Discover/register | Explain actual participation and connection options | Supplier participation and commercial terms; U |
| S2 Business/location | Record seller country, branch/dispatch locations and delivery coverage separately | Authority, source/date and location confirmation; R/P/U |
| S3 Assess connection | Identify product system, API, hosting and permissions independently of visible framework | Official system docs plus actual supplier configuration; P/U |
| S4 Permission/setup | Protect credentials; grant minimal scopes; support revocation | Written/recorded authorization and connection checks; U |
| S5 Map capabilities | Declare supported filters, stock, quantity, delivery, enquiries, cart and watches independently | Field mappings and evidence per capability; D/U for selected product/cart mechanisms only |
| S6 Preview/accept | Preview representative offers and apply onboarding checks | Actual permitted test results; none completed |
| S7 Activate | Enable only accepted capabilities | Named owner and activation decision; P/U, not performed |
| S8 Receive enquiry | Send only the buyer-approved content through an authorized channel | Action scope, recipient and duplicate-prevention evidence; U |
| S9 Reply/update | Preserve quote conditions, price basis, destination and expiry | Authorized reply/event mechanism; U |
| S10 Operate/disconnect | Monitor health; stop new calls; reconcile pending actions/watches | Revocation, update, retention and incident procedures; P/U |

## Capability dependency map
| Capability | Required for | Dependency and fallback |
|---|---|---|
| Registry and permission record | Every supplier route | Unknown identity/access blocks activation; public data does not imply partnership |
| Product search and pagination | Live comparisons | If unavailable, connection remains unsupported/pending; no silent scraping |
| Variant and unit mapping | Reliable comparison | Incomplete identity prevents exact-match grouping |
| Quantity/wholesale terms | Wholesale comparison | Missing terms become quote-needed; do not reuse retail price as a wholesale quote |
| Destination eligibility and shipping quote | Delivery comparison | Unknown remains unknown; selected supplier country alone does not prove shipping |
| Stock/offer refresh | Freshness-dependent claims | Distinguish listed availability, requested quantity and checkout acceptance |
| Enquiry/RFQ and reply | Supplier messaging | Disable sending until authorized mechanism exists; private draft can remain |
| Cart/handoff | Supplier checkout journey | Approved cart action if supported; otherwise validated product link with limitations |
| Events/permitted polling | Availability watches | Enable only supported triggers within access limits; no watch implies order consent |
| Attribution | Commission revenue | Requires program eligibility and attribution agreement; a cart API is not evidence of commission |

## Minimum records and action rules
Proposed records: supplier connection and capability evidence; buyer search requirement; location/destination versions; sourced offer snapshot; private order plan; approval record; action submission/acknowledgement; quotation; watch; incident/revocation record.

Offer snapshot minimum: supplier/offer/variant IDs, quantity and unit basis, currency/tax status, known costs and exclusions, stock semantics, seller/dispatch country, destination eligibility, source and retrieval time. Do not store an entire catalog by default.

Approval record binds buyer, supplier, action type, exact payload, plan version and relevant personal fields. Before sending, ensure the approved version is still current. An enquiry approval cannot authorize a cart or purchase. Unknown submission outcome needs reconciliation before retry; supplier errors must not be relabeled as no matching product. These controls are proposed design, not implemented.

Buyer language remains separate from country. Location collection and later use require a defined precision/retention policy. Search can use an area; exact address is requested only when necessary for an approved purpose.

## Official-source findings
| ID/source | Documented finding | Limit |
|---|---|---|
| E1 [Shopify search](https://shopify.dev/docs/api/storefront/latest/queries/search) | Paginated search, query string and product filters; product type can be selected | Does not establish our merchant access, complete category coverage or location classification |
| E2 [Shopify ProductVariant](https://shopify.dev/docs/api/storefront/latest/objects/ProductVariant) | Distinct variants; availability, pricing and quantity-related fields appear in schema | Scope, buyer/store context and actual values must be verified; fields do not guarantee a wholesale agreement or reservable stock |
| E3 [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products) | Public-facing published-product data and searchable product collection | Private/draft products are not generally available through this route; per-store extensions/terms remain unverified |
| E4 [Shopify cartCreate](https://shopify.dev/docs/api/storefront/latest/mutations/cartCreate) | Cart creation with optional lines/buyer context and a checkout URL; returns errors/warnings | Creating a cart is a write, not a completed purchase, delivery guarantee or commission agreement |

Publisher docs support plausibility of parts of the design. No supplier-specific keys, accounts, installed apps, purchases or API requests were used. No generic wholesale, RFQ, global shipping or alert implementation has been established by these four pages.

## Findings and next research
Supported at documentation level: product search, variant-based data and a supplier-native cart/handoff mechanism on the examined platform APIs.
Still unverified: real supplier authorization, geographic data accuracy, destination-specific pricing/delivery, wholesale terms, RFQ/replies, watch triggers and commission arrangements.

Next: fill a global supplier/connection evidence matrix using public official sources and representative technology/transaction cases. Record documented versus unknown for each capability and distinguish platform APIs from actual supplier participation. No exclusive country is required. Do not claim real merchant access until evidenced; contact or technical pilot requires separate appropriate authorization.

Open decisions remain local area definition, search anchor when delivery differs, single-product semantics, watch channels, account requirements, retention and optional multi-supplier plan grouping.

## Revision and stage procedure
Version 1.0: mapped every B1–B13 and S1–S10 step; added dependencies, record/approval rules and E1–E4. Feasibility PDF remains v1.8 and has not been consolidated. After each subsequent stage, add sources/dates, update status per capability, preserve earlier versions, log decisions and reconcile journey/connection documents.
