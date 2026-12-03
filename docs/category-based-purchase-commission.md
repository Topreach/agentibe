# Agentibe — Research-based product and service commission

Updated: 10 November 2026

## Confirmed decisions

Commission varies with what a supplier sells, using the website research completed before registration. Suppliers see the schedule before creating an account and accept the current schedule in their dashboard. The supplier pays commission only on a verified, attributed paid purchase. Registration, research, search, enquiries, quotation drafts, API setup and diagnostic tests create no commission accrual or collection. Automatic collection readiness remains an activation prerequisite, not an upfront charge.

## Initial configured schedule

Rate version: 2026-11-10-v1. These are Agentibe launch settings, not claims about universal industry rates or validated supplier profit margins.

| Offering | Standard purchase | Wholesale goods |
|---|---:|---:|
| General goods, furniture, clothing and ordinary services including software/web/mobile development, creative work, marketing and consulting | 5% | 3% for goods |
| Electronics, computers/laptops/phones/server hardware, food/beverages, agricultural supplies, building materials and machinery | 3% | 3% |
| Server/cloud hosting, data services/analytics/feeds and logistics | 3% | Not applicable |
| Vehicles, property, land, legal/accounting services and medical supplies | Admin-reviewed rate required | Reviewed where relevant |

Each detected offering receives its own website-specific rule. A mixed supplier is not assigned whichever rate happens to be lowest for the whole company. Unresolved website categories and rules needing review block schedule acceptance/activation until resolved; they are not silently given a default charge. Explicit existing admin-negotiated agreements remain intact rather than silently repricing previously agreed terms.

## Research, registration and changes

The server derives rules from saved source-bound category/offerings evidence, using the shared product/service taxonomy. It does not trust a supplier-provided rate or ask AI to invent a percentage. The website result includes a proposed rate table before the sign-up step. On entering the authenticated dashboard, the server creates or refreshes the account schedule from saved research, without another AI call.

Schedules have a deterministic identifier and version. Changed offering rules invalidate old supplier acceptance and collection readiness. Admin-reviewed rates use a trusted admin domain method with review evidence and persist through unchanged schedule refreshes; there is no public supplier rate-edit endpoint. An authenticated admin rate-management screen remains separate work.

## Purchase calculation

The eligible basis is the item/service subtotal after discounts, excluding separately stated taxes, shipping and customs. Each line must have a unique line id, product id/title/quantity, website id, category, mapped offering group when needed, actual retail/wholesale mode and eligible amount in the purchase currency's minor units. Trusted checkout/order integration must verify this classification and pricing from actual purchased items; buyer-selected mode or supplier UI text alone is not sufficient evidence for a lower rate.

A read-only preview computes expected fees before checkout and is explicitly not payable. Only trusted verified paid-sale ingestion records commission accrual. It requires the supplier-accepted current schedule fingerprint and exact line amounts summing to the eligible subtotal. Unknown websites/groups, ambiguous mixed offerings, invalid modes, missing reviewed rates and conflicting duplicate events are rejected for reconciliation rather than silently mispriced. The future payment adapter must coordinate checkout snapshots and delayed events; no live checkout adapter has been connected.

Rates, rule keys, eligible amounts and commission are snapshotted on each purchased line. Different currencies stay separate. Commission rounds to the nearest minor unit per line using integer arithmetic. No minimum commission has been configured.

Example: a paid EUR purchase contains EUR100 web development at 5% and EUR100 hosting at 3%; commission is EUR8, regardless of separately stated excluded charges. A EUR50 eligible refund against the hosting line reverses EUR1.50 and leaves EUR6.50. Refunds must name purchased lines and use their original rates, even after the supplier schedule changes. Provider collection/reversal evidence remains separate from commission accrual/refund adjustment.

## Remaining integration boundaries

No real payment processor, hosted checkout or signed provider webhook is connected. Actual money collection has not been enabled. Production must validate category/mode mapping from the supplier's real order system, implement provider-supported deduction and reconciliation, confirm country/category coverage, and handle old-checkout/delayed-payment events safely. Unsupported or ambiguous offerings need review before capture. Broad product/service coverage and multilingual taxonomy expansion remain ongoing work.

## Verification

132 automated tests pass. New tests cover separate research-based rates, no pre-purchase accrual, exact mixed-line totals, classification/website/mode validation, wholesale pricing, purchase idempotency, original-rate refunds, admin-only reviewed rates, acceptance invalidation and preservation of existing negotiated terms. Chrome fixture verification confirms 5%/3% rates before registration, automatic dashboard schedule creation, acceptance without charges, mixed purchase accrual, partial refund reversal, saved rates after reload and a 390px phone layout without page errors or horizontal page overflow. All test payments are isolated fixtures, not real transactions.


## Commission acceptance before API connection — 10 November 2026
The supplier journey is now company website research → company summary and researched commission schedule → company-email registration/sign-in → explicit acceptance of the current commission schedule → API configuration and connection testing → separate activation review. Declining or not accepting keeps API configuration locked; account access, company research and credential revocation remain available. No commission accrues until a verified paid purchase.

The authenticated application enforces this boundary on API setup, changed API configuration draft saves, credential storage and connection tests. UI buttons direct unaccepted suppliers to the agreement, and accepting redirects to Websites & APIs. Saved API drafts can resume only after current acceptance. Changed/review-required schedules require fresh/complete acceptance. Automatic payment readiness is still a separate activation requirement; acceptance does not collect money or activate a supplier.

Validation: 133 automated tests passed. Chrome verified HTTP403 on direct setup/configuration/credential/test attempts before acceptance, locked connection UI, and successful configuration after acceptance. Purchase/refund and reload/phone checks also passed.
