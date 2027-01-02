# Partner programme — proposed implementation specification

2 January 2027. Design backlog only; these features have not been implemented by this document change. Commercial defaults are in agentibe-global-partner-program.md and require approval before activation.

## Existing foundations and boundaries

The repository contains website/supplier agreements, enquiry and quotation references, buyer-sale attribution and commission collection logic. These are inputs, not an existing technology-partner accounting system. Supplier-account ownership, supplier-sale attribution, commission collection and partner earnings are distinct concerns. Check the actual deployed release before asserting production readiness.

Paystack setup currently supports credential storage, read-only verification and signed receipt metadata; it cannot establish partner earnings or paid payouts. Read docs/paystack-admin-setup.md. Existing bulk quotation tracking is documented in docs/bulk-procurement-workflow.md.

## Records to design

| Record | Essential data and invariant |
|---|---|
| Partner application/profile | Opaque identifier, business identity, categories, authorised contacts, review status, actor/time and accepted policy version. |
| Invitation | Partner, intended supplier/site where known, opaque token digest, expiry, redemption/confirmation status; no bearer dashboard authority. |
| Supplier relationship | Canonical business and site scope, supplier-confirmed actor/time, approval evidence, effective interval and fixed earning interval, conflict status, policy version. One applicable acquisition relationship per business. |
| Delegation | Separate supplier-approved actor, site, permissions, expiry and revocation; referral alone never creates it. |
| Earning event | Partner relationship, original sale and collected commission evidence, currency, integer minor units, policy/rate snapshot, deterministic idempotency key and adjustment lineage. |
| Statement | Frozen lines, period/currency, totals, holds, reviewer decisions, versions and export history. |
| Payout | Approved statement, verified recipient reference, amount/currency, immutable request key, provider attempt/evidence, uncertain-state reconciliation and final outcome. |
| Case/audit | Referral disputes, account changes and corrections with actor, reason, evidence access and affected records. |

Do not use cookies, mutable website labels or browser-supplied commission totals as accounting authority. Do not add personal or payment details to unprotected CSV exports.

## Role boundaries

- Public applicant: submit a bounded application; cannot approve themselves.
- Partner: own profile, consented supplier relationships and own aggregate statement information only.
- Supplier: approve/reject referral relationship and separately approve/revoke access; no access to another supplier or partner's financial data.
- Operations reviewer: validate identity, conflicts and connection status; no unilateral payout or supplier agreement acceptance.
- Finance preparer/reviewer: calculate/review statements using evidence; sensitive actions require recent MFA and an auditable permission check.
- Trusted payment integration: verify provider events and reconcile; public callbacks cannot choose the partner, rate or eligible amount.

Until delegation exists, use supplier-operated setup sessions rather than sharing credentials. Invitation tokens must be bounded, expiring and resistant to enumeration; protect confirmation/review endpoints with existing authentication, request validation, CSRF protections and rate limits as applicable. Payout recipient changes require explicit verified review and notification, not an ordinary profile update.

## Proposed page/workflow inventory

- Public partner programme page: actual benefits, supported integrations, pilot status, application CTA and no unapproved rates.
- Partner application: business information, role, relevant platforms, support capacity and privacy notice.
- Admin partner review: decision and evidence, invitation/relationship conflicts, activity and restricted exports.
- Supplier referral confirmation: named partner, scope, terms and explicit acceptance/rejection; separate from account access.
- Partner portal: confirmed suppliers, connection health, aggregate funnel and statements. Label estimated, held and paid amounts separately.
- Finance workspace: evidence-linked statement preview, approval, adjustment, payout submission and reconciliation. No manual “mark paid” without verified evidence.

## Required acceptance cases before production

1. Unauthenticated, cross-partner and cross-supplier reads/writes are rejected; exports contain only allowed data.
2. Expired/tampered/replayed invitations cannot create a second approved claim. Competing invitations require supplier confirmation and review.
3. Partner cannot accept supplier commercial terms or acquire account access through referral confirmation.
4. Same business with multiple websites cannot reset the earning period or duplicate eligible commission.
5. Accepted quotation, buyer assertion, unpaid order and uncollected commission create no payable entitlement.
6. Actual collected commission yields exactly one entitlement under the frozen policy; partial collection never overstates earnings.
7. Collection reversal, full/partial refund and repeated/out-of-order events produce auditable correct adjustments without duplicate earnings.
8. Currency minor units, transaction-level rounding and statement totals are exact, including BHD. Different currencies cannot be silently combined.
9. Business activation dates, interval boundaries, late collection and referral correction produce the intended result; no historical rate mutation.
10. Payout approval is distinct from submission and confirmation. Timeouts remain uncertain, duplicate requests are idempotent, and retries reconcile first.
11. Recipient changes, suspensions and revocation invalidate relevant access without deleting historical balances; decisions are audited.
12. Both SQLite preview and PostgreSQL production paths enforce the same rules, with migration/backup/restore acceptance where storage changes.

## Live pilot evidence

Run end-to-end with authorised real test businesses, controlled buyer requests, confirmed notification delivery and the actual intended payment process. Preserve test/prod distinctions. Do not route real money through setup-only endpoints. Publish programme availability only after supported-country/currency and provider acceptance are established.
