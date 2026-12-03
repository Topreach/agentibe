# Agentify — Private Admin Workspace

Version 1.0 · 9 November 2026

## Purpose and access

A separate, private operations workspace lets authorized staff monitor Agentify and investigate problems. Buyer and supplier accounts cannot grant themselves admin access. No public registration into admin; staff accounts are invited and assigned by an authorized administrator. A hidden URL or missing navigation link does not provide security.

Production requires server-enforced authentication, multifactor authentication, secure expiring sessions and permission checks on every read, write and export. Separate staff roles: operations (supplier verification/connections), support (assigned cases and necessary order details), finance (commission reconciliation), review moderation and security administration. Default to minimum permissions; log sensitive access and actions. Recheck permission for high-impact decisions. Never expose API secrets in dashboards or exports.

## Navigation and records

| Section | Staff can see and do |
|---|---|
| Overview | Source-backed activity totals, unresolved cases, verification queue and connection failures; show reporting period, timezone and freshness. Distinguish live data from unavailable data. |
| Suppliers | Search/filter by supplier ID, name, country and standing. Open business details, authority checks, connections, sold-product snapshots, attributable transactions, commissions, reviews and cases. |
| Transactions | Separate payment, fulfillment, refund and dispute states. Trace source evidence and Agentify attribution. Separate pending/unverified reports from confirmed records. |
| Commissions | Agreement snapshot, eligible sale amount, accrual, adjustments and settlement references. Keep currencies separate; no automatic cross-currency total or assumed payout. |
| Reviews | Purchase/completion link, moderation queue and decision reasons. Protect honest negative feedback; redact inappropriate personal details. |
| Support and cases | Buyer issue, linked order/supplier, owner, severity, deadline, evidence, supplier response, actions and resolution. General help remains available to guests. |
| Search connections | Account ownership, permission scope, acceptance state, last successful check, failures, unsupported filters and stale data. Search reachability does not prove supplier reliability. |
| Audit history | Actor, action, time, target, reasons and before/after changes. Protect audit history from ordinary staff edits; define retention before production. |

## Supplier detail and enforcement

The supplier detail provides business, products/connections, transactions, commission, reviews, cases and history tabs. Admin can request evidence, draft a supplier query, review a response, impose remediation, suspend or remove marketplace access. Require a reason, relevant evidence, a reviewable decision summary and confirmation before an enforcement action. Queries must show recipient and exact outgoing content before sending. The design preview sends nothing.

Suspension stops new search participation; removal excludes the supplier from the marketplace while retaining records needed for outstanding transactions and cases under the eventual retention policy. Neither action automatically refunds a payment or deletes evidence. Supplier response/appeal and reinstatement require documented review. Staff cannot override purchase ownership or source verification merely by editing a dashboard number.

## Monitoring design

Production alerts should be based on defined events and thresholds, not invented AI trust scores. Examples: repeated connection failures, overdue supplier response and unconfirmed delivery after the agreed milestone. Show the underlying evidence, case owner and next action. Human review is required for supplier enforcement. Activity counters must come from real stored events with defined deduplication rules. No 1M/2B growth targets appear as actual operational participants.

## Prototype and implementation boundaries

An independent interactive admin design preview includes sample supplier search/status filtering, account details, navigation and draft action feedback. All records are fictional. It is deliberately separate from the public buyer/supplier prototype. It has no authentication, network activity or live administrative power.

The existing internal SupplierAccounts service supplies some account summaries, cases, sales/commission records and status gating. It does not yet provide production authentication, granular staff roles, authenticated dashboard APIs, real-time monitoring, secure export, invitation delivery, reviewable enforcement screens or a production database. Those services must be implemented and tested before the admin section can be described as private in production.

## Next development slice

Build invite-only staff authentication and permissions, then connect a read-only supplier directory/detail screen to account services. Follow with auditable verification and case actions, transactions/commission reconciliation and event-based monitoring. Test that buyers, suppliers and unauthorized staff cannot access or mutate admin records; verify cross-account isolation and action replay protection.

## Settings and finance extension

See [Admin Configuration and Finance](Agentify-Admin-Configuration-and-Finance.md) for Google, SMTP, payment settings, commission reporting and company withdrawals. Suppliers pay the commission; rates and collection terms remain open. Preview only; no live funds access.
