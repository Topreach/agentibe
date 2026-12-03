# Agentibe — Mandatory supplier commission

Updated: 10 November 2026

## Confirmed requirement

Supplier commission is mandatory on attributed sales. The supplier pays; it is not a voluntary payment or a buyer surcharge. The user has not selected a commission percentage or payment provider.

## Implemented enforcement

- A positive commission rate, currency and eligible basis must be configured by the admin service. No default rate is invented.
- The authenticated supplier must explicitly accept the current agreement. Acceptance records the actor, timestamp and agreement snapshot/fingerprint; an admin cannot accept on their behalf.
- A verified payment integration must confirm automatic commission deduction at checkout for that agreement. Supplier-submitted JSON cannot establish payment readiness.
- Supplier approval/reactivation is blocked until agreement acceptance and collection setup are ready and there is no uncollected commission. Existing active account records without these requirements lose live driver search eligibility; records and account access remain available.
- Each driver request checks current account/connection eligibility. Uncollected commission blocks further searches without erasing the sale or forcing a provider request.
- Payment collection and reversal evidence can only be recorded by a trusted integration actor. Provider event and transaction identifiers are deduplicated; conflicting events, excessive collections and reversals exceeding collected amounts are rejected.
- Refund commission adjustments and provider reversals remain separate evidence trails. Outstanding and refund-reconciliation amounts stay separate by currency.
- Changed agreements require new supplier acceptance and collection setup. Disabling collection removes readiness.
- Supplier dashboard Overview and Sales & commission show mandatory terms, acceptance, reasons for restrictions, uncollected amounts and verified collections/reversals. There is no supplier-facing Mark as paid action.

## Collection design and remaining work

The initial policy supports automatic deduction during checkout so commission does not depend on later voluntary remittance. This is a collection-readiness gate and evidence model, not a completed payment processor integration. There is no configured provider, hosted payment onboarding, signed webhook endpoint, money movement or withdrawal service. Suppliers therefore cannot become billing-ready through the current interface alone.

Production must connect an appropriate provider and checkout/attribution flow, map supplier accounts and commission agreements to provider fee configuration, verify provider events before calling the trusted ingress, handle refunds/disputes and reconcile fees. Payment collection should be coordinated with sale recording; if sale and fee events arrive separately, access conservatively remains blocked until the fee evidence arrives. The application does not collect card/bank credentials.

Country, business-category and funds-flow coverage must be confirmed for the selected provider. A supplier-controlled external checkout or off-platform sale cannot be made automatically collectible by a dashboard rule alone; the approved checkout/fee integration must actually control or authorize deduction. No universal global provider coverage is claimed.

Sources informing the design: [Stripe Connect direct charges and fees](https://docs.stripe.com/connect/direct-charges), [Stripe cross-border payout availability](https://docs.stripe.com/connect/connect-cross-border-payouts). These establish available provider patterns and coverage constraints, not a decision to use Stripe.

## Verification

124 automated checks pass, including required supplier acceptance, blocked activation without collection setup, per-search exclusion while commission remains uncollected, trusted-only payment recording, partial collection, deduplication, overcollection rejection, changed terms and refund/reversal reconciliation. Chrome fixture verification confirms supplier agreement acceptance, continued restriction without provider setup and rejection of supplier attempts to self-record payment. All nine dashboard tabs and phone layout still pass. No real charges, provider accounts or payment credentials were created.
