# Agentify — Admin Configuration and Finance

Version 1.1 · 9 November 2026

## Required private settings

| Area | Configuration and controls |
|---|---|
| Google sign-in | Application/client ID, allowed origins and redirect settings as applicable, environment, setup status and sign-in test. Configure only credentials required by the selected flow; basic Google Identity Services sign-in does not automatically require a client secret or access to other Google services. |
| Email / SMTP | Provider or host, port, TLS mode, username, protected password/token, verified sender name/address, reply-to, templates, test delivery and failure logs. Tests require an explicit recipient; no automatic email is sent on save. |
| Payments | Provider/account reference, test/live environment, protected API keys, webhook verification secret, supported payment/payout currencies and connection health. Provider choice remains open. |
| Commission | Payer, percentage/fixed fee, eligible basis, currency, effective date, agreement version, refund handling and disclosure before checkout. No fee is assumed or activated until terms are confirmed. |
| Company payouts | Verified company bank/payout destination, masked account details, authorized finance users, payout method/schedule and limits. Changes require renewed verification and audit. |
| Operations | Staff invitations/roles, notification rules, support contacts, language configuration and retention settings. |

Secrets are entered through authenticated server endpoints into protected secret storage. Display configured/masked status rather than returning stored secrets. Log changes without secret values. Keep test and live settings separate. Provide validation and a review summary before activating settings; no browser-side secret persistence. Settings access does not automatically grant withdrawal permission.

## Commission visibility

Show transaction ID, buyer/supplier reference as permitted, payer, agreement, eligible amount, fee charged, fee collected, currency, refund/chargeback adjustments and settlement evidence. Each currency has its own reconciliation view. Distinguish accrued/unpaid commission, collected but pending funds, held/reserved funds, available platform earnings, payout in progress and completed payouts. A local commission record is not a payment-provider balance. Supplier proceeds and buyer funds must not be displayed as withdrawable Agentify earnings.

Confirmed decision: the supplier pays Agentify’s commission. Buyers are not charged this platform commission. Supplier agreements and statements must disclose the rate, eligible basis, collection trigger and refund handling before activation. Rates, billing trigger and fee collection route remain open. If payment occurs entirely on a supplier website, commission needs an agreed billing or provider fee-routing mechanism; a product-search API cannot collect it.

## Withdrawal journey

Authorized company finance user → choose currency → view reconciled available platform earnings → select verified company destination → enter amount → review fees, net amount, destination and provider estimate → reauthenticate/approve → submit once → track provider status.

Server checks permission, current provider availability, existing payout reservations, currency and destination eligibility immediately before submission. Apply a unique request/idempotency key to prevent duplicate payouts. Record provider payout reference and signed status events; handle pending, processing, paid, failed and returned outcomes through reconciliation. A provider accepting a request is not proof of bank receipt. A separate approval role/threshold can be configured as the company policy requires. Record all requests and decisions in the audit history.

Available earnings must be derived from reconciled platform-owned funds and provider limits, accounting for applicable refunds, holds, fees and previous payout requests. Do not promise universal instant withdrawal or global provider coverage. Provider eligibility depends on the selected company account and supported markets; research that route when the operating entity/provider is chosen.

## Current scope

Admin preview now has Settings and Withdrawals sections. They show unconfigured services and no connected available funds. The withdrawal review action explains the missing setup; it moves no money. No Google/SMTP/payment credential was requested, stored or changed. No bank account connected, email sent, payment collected or withdrawal initiated. Real settings storage, provider integration, reconciliation and payout execution remain to be implemented.

## Evidence checked 9 November 2026

- Google Identity Services setup: https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid
- Stripe balance example distinguishes available, pending and reserved balances: https://docs.stripe.com/api/balance/balance_object
- Stripe payout guidance explains payouts from available funds to bank accounts: https://docs.stripe.com/payouts

Stripe is an illustrative researched mechanism, not a selected provider or a claim of universal availability.
