# Complete Buyer and Supplier Journey
Version 1.0 | 9 November 2026 | STG-030 | Documentation only

## Status and purpose
This document consolidates the agreed global platform journey and identifies remaining choices. Confirmed requirements are drawn from direct user statements recorded in the Master Research Register. Detailed screens, statuses and operating rules below are design proposals unless explicitly identified as confirmed. Approval to document is not approval to implement, contact suppliers or activate transactions.

Read with [Supplier Connection Standard v0.4](Supplier-Connection-Standard-and-Installation-Design.md), [Onboarding Plan v1.3](Supplier-Compatibility-and-Onboarding-Plan.md), [Architecture Review](Multi-Supplier-API-Driver-Architecture-Review.md) and [Research Register](Universal-AI-Shopping-Master-Research-Register.md). No new external research or live supplier validation was performed at this stage.

## 1. Confirmed foundations
- Global connections between buyers and suppliers; no designated buyer country limits the design.
- Multi-supplier API drivers are the primary search architecture.
- Local suppliers match the buyer's location. For foreign searches, the buyer selects the supplier country.
- The system identifies buyer location automatically; delivery location can be edited. Seller locations are collected for matching.
- Buyer language can be changed independently of location.
- Buyer selects local/foreign, purchase mode and describes the product.
- Differentiate wholesale, retail and single-product requests.
- Help plan an order privately; buyer confirms before it is sent.
- Alert the buyer when a relevant supplier becomes available.
- Advertise the application to both buyers and suppliers.

Working boundaries requiring separate confirmation: no full catalog replication, supplier-native checkout/payment and supplier-led returns/refunds. Do not treat these working boundaries as newly confirmed by this document.

## 2. Shared location model
Keep these distinct: detected buyer location, buyer-selected search location, delivery destination, supplier business/branch location, dispatch location and returns location. Supplier country is not necessarily manufacturing origin. Language does not determine country.

Proposed location setup: offer detection with appropriate permission; show the detected area; allow correction/manual entry. Request a full delivery address only when necessary. Detection failure must not block manual searching.

Local uses the buyer's confirmed location. The exact city/area/radius remains open. When delivery changes to another location, show the difference and offer “Search near my location” or “Search near delivery location”; this is a proposed resolution, not yet a confirmed default. Do not silently move or broaden a search.

Foreign adds a supplier-country selector. Search connected suppliers based in that selected country and separately check destination delivery. If a supplier dispatches from another country or from a local warehouse, show that explicitly.

## 3. Buyer journey
| Step | Buyer experience | System behavior and exit condition |
|---|---|---|
| B1 Entry and language | Understand the buyer service and select language | Present language independently of geography; supplier participation has a separate entry |
| B2 Location setup | Allow detection or enter/correct location | Retain source and uncertainty; separate search location from delivery destination |
| B3 Supplier scope | Choose Local or Foreign | Local shows search area; Foreign asks supplier country; destination remains editable |
| B4 Purchase mode | Choose wholesale, retail or single product | Ask quantity and unit separately; show mode explanation; unresolved single-product semantics remain visible |
| B5 Describe need | Type description and provide specifications, quantity, budget and timing as relevant | Ask only missing material details; do not invent requirements or silently relax them |
| B6 Requirement review | Review a concise search summary | Show scope/country, product constraints, mode, quantity and destination; allow edits |
| B7 Search | See results progressively and understand coverage | Route through authorized drivers; distinguish pending, failed and completed suppliers |
| B8 Compare | Compare suitable offers and alternatives | Preserve variant/pack/MOQ/currency and cost basis; show unknowns, timestamps and delivery limits |
| B9 Plan order | Select offer(s) and review a private plan | Separate totals and actions by supplier; no supplier message or cart write yet |
| B10 Resolve missing terms | Review a proposed enquiry or quote request when needed | Explain missing MOQ, stock, customization, delivery, tax or other terms; avoid unnecessary outreach |
| B11 Approve action | Review exact supplier, contents, terms and shared personal data | Approval applies only to displayed message/cart action; changed material terms require renewed approval |
| B12 Supplier response or handoff | Read reply or continue to supported supplier checkout | Distinguish platform submission, supplier acknowledgement and supplier checkout completion |
| B13 Follow-up | Save a watch, revise plan or seek order help | Do not claim a purchase without supplier evidence; watches never place orders |

Buyer account/guest access and mandatory sign-in points remain open; this flow does not impose a new account requirement.

### Purchase-mode clarification
Wholesale: proposed prompts include quantity, MOQ, tiers, intended use/resale where relevant, customization and lead time. Retail: normal selling terms, variants, quantity and delivery. Single product: must clarify whether this means one unit or one SKU in any quantity. Do not encode “single product = one unit” as a confirmed rule.

A mode change must re-evaluate eligible offers; it must not silently carry retail pricing into a wholesale order.

### Comparison and order planning
Show listed price separately from estimated shipping, duties, taxes and fees. Use compatible units and pack quantities. Unknown costs are “not yet quoted”, not zero. Display estimate versus supplier-confirmed quote and any expiry.

If multiple suppliers are selected, proposed order planning presents separate supplier plans, shipping and approval actions, plus a clearly qualified combined estimate. It does not imply one cart, payment, delivery or universal checkout. Multi-supplier purchasing is proposed scope pending confirmation.

Preserve a reviewed plan while a quote is pending. Price, stock, supplier, variant, quantity, destination, message or personal-data changes must invalidate affected approval. Do not treat approval to enquire as approval to buy.

## 4. Supplier journey
| Step | Supplier experience | Required record/condition |
|---|---|---|
| S1 Discover and register interest | Understand search/referral benefits and supported connection routes | Avoid promised traffic, commissions or automatic platform compatibility |
| S2 Business and location setup | Provide business identity, country, branches, dispatch sites and delivery coverage | Record evidence/source/date; distinguish collected from verified locations |
| S3 Connection assessment | Identify commerce system or request assisted assessment | Record frontend, backend, commerce data source, hosting and authority separately |
| S4 Permission and setup | Connect existing API or install an approved connector | Declare scopes, owner, supported versions and revocation; no new implementation in this stage |
| S5 Capability mapping | Review searchable products and available functions | Explicitly mark stock, wholesale, quotes, cart, delivery and alerts supported/unsupported/unknown |
| S6 Preview and acceptance | Review how buyer-visible offers appear | Apply the existing onboarding acceptance checks; no self-declared universal certification |
| S7 Activation | Approve the permitted connection scope | Future activation limited to validated capabilities and agreed participation |
| S8 Receive approved enquiry | See item, quantity, destination and requested terms | Message has buyer authorization; avoid unnecessary personal data |
| S9 Respond/update | Supply quotation or update product/coverage data | Preserve source, quote conditions, expiry and acknowledgement status |
| S10 Operate/pause/disconnect | Maintain permissions and locations; resolve incidents or stop access | Stop new calls/watches as applicable and apply agreed retention policy |

Public API availability does not prove supplier partnership, commission eligibility or permission for private actions. Supplier app installation does not make absent stock or wholesale data available. React/Angular and other front ends do not determine local/foreign placement.

## 5. Proposed status model
| Object | Proposed states and distinctions |
|---|---|
| Search | Draft → ready → searching → completed / partial / failed / cancelled; no-match only after successful eligible search |
| Order plan | Draft → awaiting information → ready for review → buyer-approved action; approval is not an order |
| Enquiry | Draft → approved → submission pending → sent / failed / uncertain → acknowledged → response received; uncertain submission is not automatically retried |
| Cart/handoff | Draft → approved → preparation pending → prepared / failed / uncertain → supplier handoff; handoff is not payment |
| Supplier connection | Pending evidence → configured → accepted for scope → active / degraded / paused / disconnected |
| Watch | Draft → buyer-enabled → active → condition matched → notified / delivery failed → paused / expired / cancelled |

Record identifiers and action outcomes to prevent duplicate sends. A changed plan returns to review. These states are proposed documentation, not implemented behavior.

## 6. Alerts
Confirmed intent: notify buyers when a supplier becomes available. Proposed separate triggers: a newly connected matching supplier, product stock, sufficient quantity, destination eligibility or supplier reply. Final trigger selection remains open.

Watch setup should show requirement, location/country, quantity, relevant price condition if any, chosen trigger, channel, frequency and expiry. Email/SMS/push support and consent model are not selected yet. Distinguish notification delivery failure from supplier unavailability. Buyer can edit/pause/cancel. Never infer order consent from a watch.

## 7. Exception paths
| Situation | Buyer-facing response |
|---|---|
| Location denied/uncertain | Offer manual entry/correction |
| No matching local supplier or selected-country coverage | Explain the gap; let buyer choose another area/country or save a supported watch |
| Supplier timeout/access expired | Mark connection unavailable; preserve other results |
| Different model/pack/condition | Show as alternative; do not merge as identical |
| Missing stock, price tier or delivery terms | Mark unknown/quote-needed and offer a targeted enquiry |
| Destination not served | Mark offer ineligible for that destination; no unsupported delivery promise |
| Price/stock changes before action | Refresh where supported and request review of material changes |
| Submission outcome uncertain | Reconcile acknowledgement before retrying; avoid duplicate requests |
| Buyer edits delivery while quote pending | Preserve quote destination, flag mismatch and prepare revised request for review |
| Supplier disconnects | Stop new access; mark affected offers/watches appropriately and retain records only under agreed policy |

Do not broaden constraints or substitute a supplier silently. Provide clear next choices without inventing availability.

## 8. Proposed screen inventory
Buyer: welcome/language; location; Local/Foreign and supplier-country selection; purchase mode; describe need; search summary; results/comparison; order planner; enquiry/action review; replies/handoff; watches; preferences/help.
Supplier: participation information; business/location profile; connection setup; capabilities/preview; activation status; enquiries/replies; connection health; pause/disconnect.
Combining screens for usability is a later design decision; technical driver details should stay out of buyer-facing screens unless needed to explain coverage.

## 9. Decisions still required
1. Local location boundary and behavior when delivery differs from buyer location.
2. Meaning of single product; whether multiple supplier plans can be combined in one workspace.
3. Mandatory versus optional identity, account and address fields.
4. Alert triggers/channels/frequency; location and evidence retention.
5. Supplier quote authority, expiry and dispute/help boundaries.
6. Available commercial arrangements and paid-placement disclosure if later adopted.
7. Capability and regional/category validation before any live release.

Do not block global architecture documentation on selecting one launch country. Use explicit representative destinations/categories in later tests without turning them into platform restrictions.

## 10. Next verification stage and revision
Build a traceability matrix mapping B1–B13 and S1–S10 to common-driver capabilities, required data, approval rules, official evidence and unresolved gaps. Then use supplier-specific official-source research to verify what can be supported. Technical tests, supplier messages and activation are outside current authorization.

After each stage, update the research register, label confirmed versus proposed behavior, archive prior versions and reconcile changes across connection and onboarding documents. The feasibility PDF remains v1.8 and has not been consolidated with this journey.

Revision 1.0: consolidated confirmed buyer/supplier requirements, proposed end-to-end flows, statuses, exception handling and open decisions. No implementation, outreach or transactions.
