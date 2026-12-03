# Supplier Capability Profile and Acceptance Standard
Version 1.0 | 9 November 2026 | STG-034 | Proposed design, documentation only

## Purpose and authority
Define the exact connection information and future checks needed to enable each buyer-facing capability. This is an internal proposed acceptance standard, not a published certification or claim of tested supplier compatibility. The user authorized documentation; no test, supplier contact, app installation or activation is performed here.

Evidence basis: [Location/Delivery/Wholesale Review](Location-Delivery-and-Wholesale-Capability-Review.md), [Journey-to-API Matrix](Journey-to-API-Capability-Matrix.md), [Global Connection Matrix](Global-Supplier-Connection-Evidence-Matrix.md) and direct requirements in the [Research Register](Universal-AI-Shopping-Master-Research-Register.md). No new external source verification in this stage.

## 1. Reusable supplier profile
Create one profile per independently authorized connection. A marketplace driver may contain multiple seller records; platform authorization must not imply each seller's partnership or verified location.

| Group | Required record | Handling of missing values |
|---|---|---|
| Identity | Connection ID, official domain, business/seller ID, legal/display names, owner and evidence references | Unverified authority blocks activation |
| Location | Business country, local area/branches, dispatch locations, delivery coverage; source/date/status for each | Do not claim a local or selected-country match without sufficient evidence |
| Technology | Commerce system, API/version, driver family, server/hosting constraints and optional frontend | Frontend or backend language alone is insufficient |
| Access | Authorized operations/scopes, access basis, terms reference, expiry/revocation, credential-vault reference | No credentials in research files; undocumented privileged access blocks affected capability |
| Search | Endpoint/query contract, filters, pagination, catalog visibility, languages and category restrictions | Unsupported filters must be disclosed, not simulated as successful |
| Offers | Stable product/variant IDs, units/packs, currency/tax status, pricing basis, retrieval time and source link | Unknown fields remain unknown; disable misleading comparison claims |
| Stock | Available/preorder/backorder meanings, quantity precision, refresh/event support and applicable context | “Available for sale” cannot alone promise requested quantity |
| Wholesale | MOQ, increments, price tiers, unit basis, buyer/company eligibility and negotiated terms | Disable automatic wholesale price claims; offer quote-needed flow only if supported |
| Delivery | Destination inputs, item/quantity/cart dependencies, available methods, exclusions, quote validity and estimated/confirmed status | No free delivery/complete total inferred from missing cost |
| Enquiries | Authorized recipient/channel, request schema, acknowledgement, reply method, expiry and attachment limits | Disable outgoing enquiries if unsupported |
| Cart/handoff | Permitted writes, variant/quantity mapping, checkout/product URL and outcome reconciliation | A handoff never proves purchase |
| Watches | Supported triggers, event/polling method, allowed interval, destination/quantity context | Do not enable unsupported trigger |
| Commercial | Participation and attribution agreement/status, program restrictions and disclosure obligations | No commission assumed from API access |
| Operations | Rate limits, failure handling, version support, maintenance owner, incident route and disconnect policy | No owner/revocation path prevents production acceptance |
| Evidence | Official source/date, supplier confirmation, future test record and reviewer per claim | Never promote documented to tested automatically |

Seller country is not item origin or warehouse country. Buyer detected location, selected local search area and editable delivery destination remain separate.

## 2. Capability status and decision record
For every capability store separately:
- Evidence status: unknown / documented / supplier-confirmed / tested / unsupported / not applicable.
- Enablement status: disabled / pending review / accepted for stated scope / paused / revoked.
- Scope: merchant/store/channel, region/destination, categories, buyer context, version and applicable restrictions.
- Evidence references, acceptance criteria, result, reviewer, date, recheck trigger and unresolved gaps.

“Tested” means the defined future checks were actually run with permission; it does not mean permanently enabled. An acceptance decision must state which operation and context it covers. No supplier is accepted under this document.

## 3. Baseline gates
All future activations require verified authority, permitted data use, protected credentials where needed, validated supplier endpoints, an accountable owner and a working pause/revocation plan. For geography-based search, supplier location evidence must support the user's selected scope.

| Capability | Future check and pass condition | Failure treatment |
|---|---|---|
| C01 Search | Known eligible published item found; irrelevant constraints and pagination handled; no private catalog/customer leakage | Keep search disabled if wrong/private data; return explicit unsupported/partial status for documented limits |
| C02 Variant comparison | Distinct model/size/condition/pack retained; stable identity and price currency/units mapped | No exact-match grouping for ambiguous offers |
| C03 Location routing | Known seller/branch location maps correctly to local or selected supplier country; dispatch separately displayed | Mark geography unverified; do not claim filter satisfied |
| C04 Stock refresh | Available, unknown, backorder and requested quantity interpreted correctly; retrieval time displayed | Disable quantity/stock guarantees and stock-dependent watches |
| C05 Wholesale pricing | MOQ/increments/tiers calculated on correct variant/unit; correct authorized buyer/company context; no cross-buyer price leakage | Show quote-needed/unknown; disable protected price exposure |
| C06 Delivery quote | Correct destination/items/quantity; allowed cart context; costs, exclusions and expiry preserved; unsupported destination handled | No complete landed-total claim; display quote-needed or ineligible as appropriate |
| C07 Enquiry/RFQ | Approved exact payload reaches correct recipient; acknowledgement distinct from response; uncertain outcome reconciled before retry | Keep send disabled; private drafting may remain |
| C08 Cart/handoff | Approved variant/quantity/destination used; changes reviewed; returned URL and errors handled; duplicate prevention verified | Disable cart writes; use validated product link only if suitable |
| C09 Watch | Chosen condition checked under allowed access; one state change does not generate repeated alerts; pause/cancel/disconnect stops checks | Disable affected trigger, preserve clear notification status |
| C10 Attribution | Contract/program permits intended flow; test/report evidence covers attribution and exclusions | No revenue forecast represented as established commission |
| C11 Operations | Simulated/authorized failure checks preserve other suppliers' results; access expiry, schema error and rate limit remain distinct from no-match | Pause affected capability or connection; no silent fallback |
| C12 Disconnect | New calls stop; permissions revoked as appropriate; pending actions reconciled; watches stopped; retained records follow policy | Do not accept production connection without remediation |

All checks above are proposed future acceptance scenarios, not software tests run in this stage. Region/category-specific compliance and trade restrictions require separate applicable review; this checklist does not certify worldwide legality.

## 4. Approval and data-sharing dependencies
Search and private planning do not authorize writes. For a supplier-side cart or delivery-quote operation involving personal data, show purpose, recipient, data and action before buyer approval. Bind approval to payload and plan version. Changed supplier, variant, quantity, destination, material cost or personal fields requires renewed review.

Some quote operations need a supplier cart/session. Mark that dependency in the capability profile; do not silently create carts during comparison. Use only necessary destination detail for the operation. A protected wholesale context must belong to the authorized buyer/company.

Enquiry approval is not cart approval; cart approval is not payment approval. Unknown submission state needs reconciliation rather than blind retries. Location detection permission does not authorize sharing precise location with every searched supplier.

## 5. Proposed review procedure and owners
1. Research reviewer records public official evidence and unknowns.
2. Supplier-authorized contact confirms participation, locations and scopes when outreach is separately authorized.
3. Integration reviewer prepares field mappings and future acceptance cases.
4. Authorized pilot executes permitted checks in an appropriate environment; no paid order is implied.
5. Product/operations owner records scope-specific enablement and outstanding limitations.
6. Operations periodically reviews evidence and rechecks after credential, API, ownership, location, delivery, price-context or schema changes.

These are role responsibilities, not appointed people. Review intervals and service targets remain open. Do not create arbitrary latency guarantees.

## 6. Blank acceptance decision template
Connection/supplier: not selected
Capability/version/context:
Buyer requirement/journey step:
Required fields and permitted scopes:
Official evidence/source/date:
Supplier confirmation: not obtained
Checks planned:
Checks executed/result: not executed
Remaining gaps:
Decision/reviewer/date: pending
Recheck trigger:
Buyer-facing limitation:
Disconnect/incident owner:

## 7. Representative future scenarios
- Local buyer and matching seller branch; foreign seller with local dispatch remains explicitly labeled.
- Foreign country selected; a marketplace/item-location field alone fails business-country verification.
- Buyer edits delivery after quotation; previous quote cannot be treated as current.
- Wholesale MOQ not met; incompatible pack/unit or missing company authorization.
- One supplier times out while others succeed; no fabricated no-match status.
- Price changes before a cart action; buyer reviews revised action.
- Send acknowledgement uncertain; prevent duplicate enquiry.
- Supplier disconnects while a stock watch is active; stop new checks.
These scenarios are design cases, not actual outcomes or performance results.

## 8. Revision and next work
Version 1.0: profile fields, evidence/enablement distinction, twelve capability gates, dependencies, owners and decision template. Register updated separately. Feasibility PDF remains v1.8.

Next proposed work: consolidate the architecture, journey, capability findings and open decisions into a coherent updated feasibility report, preserving evidence limits and replacing stale country assumptions. Do not treat completion of documentation as proof of supplier access or commercial viability.
