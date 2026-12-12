# Admin interface review - 13 December 2026

This review covers the PostgreSQL admin website. It refines the existing application; it does not certify production capacity or activate external providers.

## Shared components

- A role-filtered page finder opens accessible admin destinations. Sidebar text labels, icons, active states and the mobile menu remain available.
- Tables have descriptive headings/captions, column headers, independent search, loaded-record status filters, clear/reset actions, result counts, and separate initial-empty and no-match states. Controls work with keyboard focus and native inputs. Horizontal scrolling stays inside each table.
- Search in a table filters only the bounded page already returned by its endpoint. It never claims to search every supplier, email or transaction. Registered-account lookup remains a server query by exact registered email, with existing cursor pagination.
- Filters are scoped to their own table. Filtering orders does not hide global currency balances or another table's receipts. Pagination is attached to its corresponding records wherever the existing endpoint provides separate cursors.
- Status badges distinguish success, attention, restriction/failure and neutral states using text as well as colour.
- Financial amounts are formatted from integer minor units without conversion through unsafe JavaScript numbers. Shared order balances use BigInt subtraction.
- Configuration subpages suppress repetitive introductory cards. Mobile shows an explicit section selector with every available section, rather than hiding most sections in a horizontal strip.
- Read-only auditors can inspect records without being offered unsupported mutation controls. Existing server role checks, recent-MFA requirements and audit trails remain authoritative.
- Pending settings, email and interest responses cannot overwrite a different or newer active page. Collection actions are single-flight in the UI; existing server financial safeguards remain unchanged.

## Page review

| Area | Applied review |
| --- | --- |
| Overview | Consistent actions and metrics; no record-filter field on a page with no table |
| Suppliers and buyers | Clear registered-email lookup, account details, table filtering, counts, cursor navigation |
| Support and complaints | Scoped conversation search/status filters, readable thread dialogs, accurate email-notification wording |
| Supplier queries | Consistent list and resolution forms; private buyer messages remain private |
| Website connections | Labelled statuses and record dialogs; corrected mobile overflow |
| Interest and waitlists | Searchable loaded records, review dialog, clear unverified-contact status |
| Reviews | Searchable moderation table; review text/rating remain visible to read-only auditors |
| Sales and commission | Balances and orders before billing setup; exact currency display; independent table filters and pagers |
| Commission rates | Existing server supplier lookup and revision safeguards; consistent tables and editor spacing |
| Sale confirmation | Consistent reporting tables; empty-connection provisioning and read-only controls are disabled accurately |
| Email operations | Separate message and suppression tables; only supported cancellation/reconciliation actions; read-only message inspection |
| Audit trail | Separate administrator and supplier-account histories, readable actor labels, safe metadata and independent cursor pagination |
| Application health | Existing health checks retained within the shared visual hierarchy |
| Admin security | Existing authenticator, recovery, password, session and operator forms retained with consistent table/dialog styling |
| General, buyer Google, SMTP, templates, billing, social and supplier policy settings | Compact focused layout, complete mobile section selection, consistent fields/actions; no secrets exposed |

## Verification

Isolated browser tests use PostgreSQL fixtures and synthetic accounts, support cases, orders, reviews and mail records. They visit the 16 primary page types and eight configuration sections on desktop/mobile, exercise search/reset/no-results/status filtering, exact account lookup, large-value currency display, email-state controls, delayed-response navigation and auditor inspection. SMTP is simulated; no real email, supplier messages, OpenAI calls or charges are made.

Provider configuration, real delivery, actual bank/provider reconciliation and target-load/failover acceptance remain deployment checks.

Design references: [Carbon data-table usage](https://v10.carbondesignsystem.com/components/data-table/usage/) for table toolbars and scoped search, and [WAI table captions](https://www.w3.org/WAI/tutorials/tables/caption-summary/) for accessible table identification. These references guide components; this review does not claim a formal accessibility certification.

## Audit trail follow-up

The Audit trail uses a dedicated view rather than the support-inbox renderer. Administrator events come from `admin_audit`; supplier-account changes come from `agentibe_account_audit`. Both sources use existing tables and retain independent 25-record cursors. Requests require the audit permission. Only event metadata is returned; raw payloads, secrets, correction reasons and private conversations are excluded. Administrator identity labels are resolved from the recorded operator identity when available; raw identifiers remain in protected records and are not shown in the everyday view. Each history has its own loading, retry, empty, search and pagination state, so one unavailable source does not erase the other. No schema migration is required.

### Audit presentation cleanup

The default business-activity view excludes routine password, MFA and step-up confirmations at query time; the security/all-activity views retain access to those events. No history is deleted. The interface shows readable activity descriptions and areas, administrator email labels or business names, without raw operator/account/record identifiers. Technical loaded counters, duplicate captions and the generic loaded-record wording are removed from this page. Search is labelled simply ?Search activity? and the clear action appears only when useful. Each history still uses bounded cursor pages.
