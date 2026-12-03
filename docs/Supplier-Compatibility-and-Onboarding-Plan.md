# Supplier Compatibility and Onboarding Plan
Version 1.3 | 9 November 2026 | Documentation only

## Purpose and boundaries
Turn the multi-supplier API driver design into a repeatable assessment and onboarding process. This plan defines future checks; it does not certify any supplier, implement a connector or authorize supplier outreach. No suppliers have been assessed against it yet.

User-confirmed direction: accommodate different website technologies, use supplier search APIs through drivers, distinguish local and foreign suppliers, support different purchase modes, selectable buyer language, private order planning, confirmation before sending and availability alerts.

Related documents: [Connection Standard v0.2](Supplier-Connection-Standard-and-Installation-Design.md), [Architecture Review v1.0](Multi-Supplier-API-Driver-Architecture-Review.md), [Research Register](Universal-AI-Shopping-Master-Research-Register.md). Existing official-source findings remain in the connection standard; this stage adds a proposed process, not new supplier access evidence.


## Confirmed buyer-to-supplier location routing
STG-028 | 9 November 2026 | Direct user clarification.

Local: connect the buyer to suppliers in the same location. The precise meaning of “same location” (for example city, area or distance) remains to be defined; do not silently reduce it to same country.

Foreign: after choosing foreign suppliers, the buyer selects the country where the supplier is based. Route searches to connected suppliers in that selected country. Do not automatically search all foreign countries or confuse supplier country with product manufacturing origin. Keep actual dispatch country and delivery eligibility visible separately.

Journey: choose Local or Foreign → for Local confirm buyer location; for Foreign choose supplier country and confirm delivery destination → choose purchase mode → describe item/quantity → search eligible suppliers → plan privately → buyer confirms any outgoing action.

Request design additions: search mode, confirmed buyer location/delivery destination and selected supplier country for foreign searches. Supplier metadata needs location, country and supported delivery coverage. A supplier in the selected location still needs to support the requested delivery/product/quantity.

If no eligible connected supplier is found, explain the coverage limitation and offer the buyer a choice to change scope. Do not broaden location or country without the buyer's choice. Independently selectable buyer language remains unchanged.

This direct user rule supersedes the earlier provisional same-country-only local classification and unrestricted international routing examples. It is a documentation requirement, not implemented functionality.

## 1. Global scope and representative assessment cases
Confirmed scope: global connections between buyers and sellers/suppliers, with no particular country selected or required as the platform's starting scope.

Treat location as transaction-specific information: a buyer supplies a delivery destination when needed; supplier records preserve legal seller country, dispatch locations, delivery coverage and returns location. Global design does not mean every supplier can deliver every product everywhere. Show actual eligibility and unknowns rather than promising worldwide fulfillment.

Local/foreign is relative to the buyer's chosen destination; the precise classification rule remains open. Preserve seller location and dispatch location separately, including foreign sellers dispatching locally. Buyer language is independently selectable.

Use representative scenarios to assess architecture without designating an exclusive market: domestic delivery, cross-border delivery, foreign seller/local dispatch, unsupported destination, mixed currencies, language switching, single-unit retail and quantity/wholesale enquiries. Example countries used in later checks are test inputs, not launch decisions.

Proposed supplier assessment cases should cover varied commerce systems, authorized APIs, custom servers and restricted/no-API sites across regions where evidence is available. Do not require a fixed country or category before continuing public documentation research. Category-specific attributes and transaction rules still need explicit evidence when those cases are assessed.

## 2. Supplier assessment record
Create one record per supplier:
- Identity: assessment ID, business name, official domain, legal seller identity and evidence of authority to connect.
- Geography: legal seller country, dispatch locations, delivery coverage and returns location, separately evidenced.
- Technology: visible interface if known; actual commerce product system; server/runtime if known; hosting restrictions; versions; API documentation.
- Access: public/authorized endpoint, installation rights, permission scopes, terms, limits, credentials owner and expiry/revocation process.
- Data: searchable catalog subset, variant identifiers, pricing currency/tax basis, stock semantics, MOQ, pack size, price tiers, delivery and exclusions.
- Actions: refresh, enquiry/RFQ, cart preparation, checkout handoff, tracking and watch/event support, each declared separately.
- Operations: supplier contact role, integration maintainer, support route, incident owner and change-notice process.
- Evidence: official URL/document, retrieval date, claim, limitation, next verification step and reviewer.
- Outcome: selected route, gaps, permitted scope, assessment status and next action.

Never store credentials in the research register. “Unknown” must stay distinct from unsupported, not applicable or verified.

## 3. Select the connection route
| Finding | Proposed route | Conditions |
|---|---|---|
| Authorized existing API meets required search needs | Our supplier-specific API driver | Verify actual store access and mapping; an extra supplier plugin may be unnecessary |
| Supported commerce system needs added fields or installation | Approved platform app/plugin | Supplier controls installation; required data must exist in the supplier system |
| Custom server can expose the common contract | Supplier-side endpoint/package or existing API adapter | Confirm deployment rights and maintenance ownership |
| Legacy/proprietary interface is authorized | Translation gateway assessment | Estimate mapping, reliability and support effort before acceptance |
| Public interface only, no authorized backend connection | Pending/unsupported | Do not claim React/Angular detection provides access or silently switch to scraping |
| No structured inventory/product system | Separate capability-gap assessment | A browser script cannot create reliable stock, wholesale terms or checkout |

Record React/Angular/Vue separately from the backend. Two suppliers with identical front ends may require different drivers; different front ends may share the same commerce API.

## 4. Supplier onboarding journey
| Stage | Supplier-facing experience | Review evidence and exit condition |
|---|---|---|
| Eligibility | Explain supported connection routes and information needed | Business/domain authority and permitted integration established |
| Connection choice | Supplier selects known platform or asks for assisted assessment | Route and technical owner recorded |
| Access review | Show requested permissions and purpose | Supplier grants only approved access; commercial participation tracked separately |
| Setup | Install/configure approved connector or connect existing API | Credentials protected, endpoint verified and revocation documented |
| Business settings | Review seller, dispatch, delivery, language and purchase modes | Required identity/geography fields reviewed; gaps remain visible |
| Mapping and preview | Preview a representative offer | Variant, pack/unit, currency, stock and terms mapped without invented values |
| Acceptance | Review supported and unavailable functions | Future connection checks passed for the requested scope |
| Activation | Approve publishing the connection's supported capabilities | Responsible owner signs off and activation record exists |
| Operation | See health, incidents and available updates | Monitoring, support and version policies agreed |
| Pause/disconnect | Stop new access and revoke connection | Watch behavior, retained evidence and deletion policy applied explicitly |

These are designed future product steps, not implemented screens. Do not promise one-click setup before measuring actual supplier effort.

## 5. Capability acceptance checklist
| Check | Future pass evidence | Consequence of failure |
|---|---|---|
| Identity and permission | Supplier authority and approved data/action scopes | Block activation |
| Search | Known published products returned with correct identifiers and pagination | Block search capability |
| Price and quantity | Currency, tax status, unit/pack basis, MOQ and tiers correct where provided | Limit affected purchase modes or mark price quote-needed |
| Variants | Size, model, condition and bundle differences preserved | Do not combine as exact matches |
| Stock | Available/unknown/preorder status and quantity meaning correctly mapped | Disable stock-dependent claims and watches |
| Geography | Seller/dispatch/destination facts distinguished | Do not present unverified local/foreign classification |
| Delivery/cost | Destination eligibility and quote exclusions visible | Show unknown/quote-needed; never invent a total |
| Failure behavior | Timeouts, limits and permission failures remain distinct from no match | Block activation if misleading or unsafe |
| Privacy/security | Search does not expose private customer data; credentials protected | Block activation |
| Enquiry/cart | Buyer-approved payload and duplicate prevention verified | Keep write capability disabled |
| Handoff | Supplier URL and variant/quantity handling verified | Offer supported product link only, or disable handoff |
| Disconnect | New calls stop; revocation, watches and retained records handled | Block activation |

Read-only search can be accepted without optional write features if its limitations are clear. Acceptance of search does not approve checkout, stock watches, wholesale or delivery quotations.

## 6. Approval, alerts and operating controls
Search creates no purchase commitment. Draft enquiries must show recipient, item, variant, quantity, terms sought and personal data to be shared. Buyer approval binds to the displayed action; material changes require review again. Supplier acknowledgement is separate from our submission status.

A watch must record the buyer's requested condition and notification preference. Distinguish stock becoming available, quantity sufficiency, delivery eligibility, a connected supplier joining and an enquiry reply. Activate only supported triggers after the buyer's choice. Alerts never authorize orders.

Respect supplier rate limits and authorized access terms. Record partial coverage and timestamps. Define future service targets from observations rather than adopting the supplied report's latency guarantees. Each integration needs an owner, supported version range, change review, rollback/pause route and incident communication policy.

## 7. Evidence matrix template
Use these columns for each supplier: ID; market relation; category; domain; frontend; commerce system; backend; evidence URL/date; authorized access status; route; search; variants; unit/pack; MOQ/tiers; stock; destination delivery; enquiries; cart/handoff; watch; attribution; limits; maintainer; gaps; outcome; next evidence.

Allowed capability values: unknown / documented / supplier-confirmed / tested / unsupported / not applicable. “Documented” is not equivalent to “tested.” Add evidence references to every positive claim.

Initial placeholders:
| Case | Selection target | Access/capabilities | Outcome |
|---|---|---|---|
| S-01 | Local candidate, common commerce platform | Unknown; supplier not selected | Pending representative supplier selection |
| S-02 | Local candidate, different product system | Unknown; supplier not selected | Pending representative supplier selection |
| S-03 | Foreign candidate with quantity/wholesale needs | Unknown; supplier not selected | Pending representative supplier selection |
| S-04 | Foreign candidate, different integration route | Unknown; supplier not selected | Pending representative supplier selection |
| S-05 | Restricted/no-API assessment case | Unknown; supplier not selected | Pending representative supplier selection |

These are illustrative case slots, not supplier records or a fixed country-based cohort. Local/foreign labels depend on the destination used for that scenario.

## 8. Assessment decisions and cost evidence
Possible outcomes: eligible for specified read-only scope; eligible with separately approved optional capabilities; pending evidence; unsupported for current release. Do not collapse these into a universal compatibility score.

For each connection, estimate setup effort, supplier effort, approval lead time, recurring API charges, maintenance, support and optional write complexity. Label estimates separately from observed time or written quotes. No cost/timeline adjustment is justified until actual supplier evidence is gathered.

Compare representative tasks against existing tools/manual search using matched product requirements and destination. Record supplier coverage, price freshness, completeness, time to a usable order plan and buyer effort. Define success thresholds before any pilot; do not invent favorable results.

## 9. Next stage and unresolved decisions
Proceed with a global supplier connection capability matrix using representative technology and transaction scenarios. A first buyer country/category is no longer a prerequisite. Record source coverage and limitations; a sample cannot certify every region or product.

Conduct public official-source supplier/API research and fill the matrix where evidence supports it. Supplier-specific access and commercial participation remain unverified until confirmed. Supplier contact and technical pilots require appropriate authorization; this documentation task does not send messages or activate connections.

Outstanding decisions include the precise local/foreign rule, Single Item meaning, cache/evidence retention, supplier participation and commission model, notification triggers, package support ownership and pilot success criteria. Regional shipping, currencies, taxes, restrictions and legal requirements must be checked for actual intended transactions, not assumed uniform worldwide.

## 10. Update process and revision history
After each assessed supplier: update the evidence matrix, attach source/date/limitations, record capability gaps and route rationale, log changed decisions and leave unverified fields open. After each research stage: revise the master register, preserve prior document versions and update the next task. Scope changes trigger cost, data, permissions and approval-flow review.

Revision 1.0 / STG-026: created assessment record, route rules, onboarding journey, acceptance checks, case slots and evidence process. No suppliers selected, contacted, tested or activated. The consolidated feasibility PDF remains v1.8 and must be read with later architecture/connection documentation.

Revision 1.1 / STG-027: user confirmed global scope without a particular country. Superseded the country/category prerequisite; retained transaction-specific destination checks and unverified coverage limitations.

## Buyer location detection and seller location collection
STG-029 | 9 November 2026 | Direct user requirement and proposed handling.

Confirmed: the system can identify buyer location automatically; the buyer can edit the delivery location; seller locations are collected for matching buyers and suppliers in the same location.

Proposed flow: offer location detection with appropriate device/browser permission → display detected area → allow manual location entry or correction → Local/Foreign selection and existing purchase-mode/item journey → use seller location records to find eligible suppliers. If detection is unavailable, denied or inaccurate, manual entry remains available. These are design behaviors, not implemented or tested capabilities.

Keep detected buyer location, buyer-selected local search location and delivery destination as distinct fields. Do not assume detected coordinates are a complete delivery address. Show the current search location and delivery destination clearly. Proposed default: begin local search around detected/confirmed location; if delivery is edited, ask whether local matching should move to the new destination rather than silently changing search scope. This default is a recommendation pending a final journey decision.

Collect seller business location and branch locations with source and update date; preserve seller country, dispatch locations and service coverage separately. Reconcile website/API-sourced addresses with supplier-confirmed records where possible. An office address alone does not prove stock or delivery availability. Recheck supplier eligibility for the actual destination.

Foreign flow remains buyer-selected supplier country; automatic buyer detection does not choose that country. Buyer language stays independently selectable. Before any approved enquiry/cart action, use the buyer's latest reviewed delivery details and share only what that action requires.

Open details: geographical granularity for same-location matching; permitted location precision/retention; how branches and multiple dispatch sites appear; final behavior when delivery destination differs from current buyer location. No particular country is required for the platform design.
