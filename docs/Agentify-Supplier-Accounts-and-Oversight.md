# Agentify — Supplier Accounts and Oversight

Version 1.0 · 9 November 2026 · Development foundation v0.4.0

## Approved direction

Suppliers create and control their product-search access. Agentify provides platform-specific instructions or a connector starter. The supplier installs/configures it on their system and registers the endpoint and a secure credential reference in their Agentify account. Generating an API description alone does not install an API. Existing authorized search APIs remain an option. Public search interfaces may need no secret.

## Supplier account sections

| Section | Required record and behavior |
|---|---|
| Business | Business name, website, country, area, contact and verification references. Material identity/location changes require renewed verification. Branches, dispatch locations and asset origins will need separate expanded records. |
| Search connection | Account-owned endpoint, scopes, acceptance evidence and connection status. Credentials belong in secure server-side storage, never the public profile. |
| Products | Live source-linked results plus immutable sold-item title, identifier, variant and quantity snapshots. A complete synchronized catalog/dashboard remains to be built. |
| Sales and fulfillment | Supplier order reference, Agentify attribution, buyer reference, source evidence, currency, amount, paid status and separate fulfillment status. A click or enquiry is not a sale. |
| Commission | Recorded agreement, eligible amount, rate, currency and accrual. Each sale retains its agreement snapshot. Refund events append adjustments. Accrued commission is not collected or settled money. |
| Reviews | One review per source-recorded purchase from its authenticated buyer; moderation status and reasons. |
| Queries and cases | Admin concern, evidence reference, response deadline, supplier response, resolution and reason. No messages are sent by this internal module. |
| Account standing | Pending verification, active, suspended or removed. Suspension/removal blocks subsequent supplier searches while preserving historical evidence. |

## Account and admin journey

1. Supplier registers their business and establishes website authority.
2. Agentify identifies the product system with supplier confirmation, provides API guidance and creates a disabled account-linked draft.
3. Supplier configures search access in their own system. Agentify validates permission, response mapping, supported filters and sample results.
4. An authorized reviewer accepts the connection and approves the account. The supplier can then participate in buyer searches.
5. Verified order/payment notifications with Agentify attribution create sales records. Fulfillment updates, reviews and refund adjustments enrich the account history.
6. Admin monitors records, opens a documented query, reviews the supplier response, and records an appropriate decision: no breach, warning, remediation, suspension or removal.
7. Reinstatement requires a recorded admin decision and valid verification/connection evidence. Retention and deletion rules must be defined before production.

## Implemented now

Internal SupplierAccounts domain methods support account creation/editing, admin summaries, activation, account-bound connection checks, sale records, commission accruals/adjustments, fulfillment records, purchase-linked review moderation, cases and audit history. Views enforce supplier/admin separation and return copies. Money uses integer minor units; commission rounds half up. Duplicate event identifiers are checked. Optional JSON persistence is for single-process development.

Search drivers require an active owner account and an accepted matching connection before each request. CLI operators supply a locally prepared account store using --accounts path/to/store.json alongside --supplier-check or --supplier-search. Disabled example connections make no supplier requests.

## Required before live service

Authenticated supplier/admin screens and server endpoints; independently verified signed order/payment events; secure credential intake and rotation; production database transactions and concurrency controls; stronger schema validation and event reconciliation; monitoring and notifications; operational case handling and appeals; retention and access policies. The caller-supplied internal actor is a trusted-service boundary, not an authentication system. Evidence references are recorded but not independently verified by this module. A removed account can still receive historical sale/refund evidence for reconciliation. Already-running supplier requests are not canceled by a subsequent suspension.

No live supplier was activated, no actual sale or review imported, no commission collected and no supplier contacted. The visual prototype has not yet been connected to these account services.

## Verification and next stage

43 automated tests pass across retrieval, connections, setup and account workflows, including 11 account tests. Next build the authenticated supplier account and admin console against these services, then test a consenting supplier's verified event integration. Select commission terms and settlement mechanics through explicit commercial decisions; no universal fee is assumed.

## Buyer review eligibility update — 9 November 2026

Reviews now require recorded fulfillment confirmation as well as authenticated purchase ownership. See [Buyer Accounts, Guest Access and Reviews](Agentify-Buyer-Accounts-Guest-Access-and-Reviews.md) for optional Google sign-in, guest access, order claiming and support. Automatic invitations are not yet implemented.

## Commission payer confirmed — 9 November 2026

Suppliers pay Agentify’s commission. Buyers are not charged this platform commission. Each supplier agreement records the applicable rate, eligible basis and collection/refund terms; no universal rate has been selected. Admin finance reports distinguish accrued fees, received funds and available company earnings.
