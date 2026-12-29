# Admin, supplier dashboard and email review

Reviewed on 29 December 2026 in the local source workspace. No production account, configuration, supplier connection or email has been changed from this environment.

## Changes

- Fixed low-contrast administrative labels, instructions, settings descriptions and empty states, and supplier overview, finance, connection, settings and support copy. Preserved light text on dark support surfaces.
- Fixed health-state colours: a missing worker heartbeat and warning-level alerts no longer use the healthy green state.
- Added company-email verification to the supplier overview for unverified accounts. Verified accounts keep a clean overview; Account & Settings retains the full status. Resend remains an explicit user action, with truthful queued wording and clear unavailable-status handling.
- Updated Admin's social-link instructions to match the implemented configured-profiles-only behaviour.
- Added HTTP-level signup tests for automatic verification queueing, disabled delivery, and mail failure after account creation. Account creation is preserved and provider errors are not exposed.
- Added real-interface browser regression checks across all Admin/supplier sections and the verification-link confirmation screen. Supplier account verification tokens are removed from the address bar and are submitted only after explicit confirmation.

## Detailed interface coverage

| Admin area | Scope |
|---|---|
| Overview | Operational counts, buyer/supplier roles, payment responsibility |
| Suppliers and buyers | Private registered-account directories, empty states and lookup controls |
| Website connections | Connection-review records, tests and exception handling presentation |
| Interest and waitlists | Self-submitted records and honest contact status |
| Support, complaints, supplier queries | Separate private conversation areas and response controls |
| Reviews | Purchase-linked moderation interface |
| Sales and commission | Separate currency/receipt/billing sections; fixture review makes no charges |
| Rates and sale confirmation | Lookup, website reporting and independent confirmation entry points |
| Email | Queue/status/recipient suppression interface; disabled sending does not claim a connected sender |
| Audit | Independent administrator and supplier activity areas |
| Application health | Worker/queue/provider readiness and warning presentation |
| Admin security | MFA, recovery, password, session and operator entry points |
| Settings | General, buyer Google, SMTP, templates, billing, security, readiness, social and supplier policy |

| Supplier area | Scope |
|---|---|
| Overview | Next steps, website health, company-email verification and deliberate resend |
| Enquiries | Buyer requests and quotation controls |
| Orders | Fulfilment records and empty-state navigation |
| Reviews | Purchase-linked feedback and response interface |
| Sales | Currency-separated commission/receipt views and agreed calculation explanations |
| Growth | Research/report entry points without a live AI request |
| Websites & APIs | Website scope, declarations, setup/test/eligibility presentation |
| Account & Settings | Company profile, verification, attribution, preferences and security |
| Help & Support | In-app requests, administration queries and help/navigation |

The browser checks use the actual HTML/scripts/styles with synthetic API responses. Protected dashboard HTML is provided by the browser fixture only; the real server's dashboard sign-in protection was observed and has not been relaxed. These checks do not establish database persistence, real operator permissions or live supplier success. Those are covered separately by backend tests and still need hosted PostgreSQL/deployed acceptance.

## Automatic verification and connection conditions

Automatic supplier signup verification is already implemented in the shared PostgreSQL route. It queues a worker job only when email is enabled. The sender uses protected Admin SMTP configuration, encrypted transport, bounded timeouts and a durable job. Verification expires after 30 minutes; the server rejects used, expired and superseded links.

Connection activation requires a verified company inbox, a current successful known-item test matching the website configuration, website-specific API authorisation, accepted applicable terms and an unrestricted account. Routine eligible connections are reconsidered automatically. Email verification does not certify business ownership, supplier fulfilment or supplier-site order attribution. Enabling commercial handoff additionally requires verified attribution; it must not be bypassed to obtain a green connection label.

The last supplied production record counts showed zero supplier connections. No live catalogue, ownership, checkout, refund or provider call was performed in this review. No PostgreSQL service is connected to the local test environment, so the shared integration suite was not rerun here.

## Spaceship setup and remaining host work

The owner identified Spaceship and `support@agentibe.com`. The [provider-specific setup guide](spaceship-supplier-email-setup.md) records verified public SMTP settings, the exact shared-runtime flag, both-service activation, private Admin entry, real inbox acceptance and DNS checks. The local DNS probe timed out; this is not evidence of missing records.

Real sending remains unverified until the mailbox password is entered privately, both Ubuntu processes load `AGENTIBE_ACCOUNT_MAIL_ENABLED=1`, SMTP is saved/verified, and a test plus supplier verification email actually arrive. SMTP and sending permission alone do not connect an incoming mailbox. Do not paste SMTP passwords, environment files or verification tokens into chat.

## Evidence

Application regression: 702 tests, 698 passed, four PHP-dependent skips, zero failures. Source inventory matches 152 files. Focused signup/mail/dashboard model tests: 19 passed. The current browser and rebuilt-native results are recorded under `work/dashboard-review-*`; logs are local and ignored by Git.

Final web suite: 87 passed across desktop, phone and 320-pixel widths, including 12 dashboard/verification scenarios. Those scenarios visit all 16 Admin page types, nine settings sections and nine supplier sections per viewport. Rebuilt native-screen checks: 15 passed, seven intentional other-role skips. No failing checks remain in these runs.

Changes remain local. Native assets were rebuilt for browser verification; existing previously produced APKs are not claimed to contain this subsequent dashboard update. Build signed store candidates from the final pinned source after hosted checks and device acceptance.
