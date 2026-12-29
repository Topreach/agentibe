# Testing tools and optional supplier two-factor authentication

No individual test tool proves that an application cannot fail. Use several checks before release, then monitor real failures and rehearse recovery.

## Testing stack for Agentibe

| Layer | Tool | Agentibe use and remaining work |
|---|---|---|
| Browser journeys and accessibility | Playwright + axe-core | Existing Chromium, Firefox and WebKit matrix, desktop/phone layouts, dashboards, forms, comparison, PWA and installed-extension checks. Extend it whenever a user-facing flow changes. |
| Business correctness and isolation | Node tests + isolated PostgreSQL integration/contract tests | Existing real transactions, queue workers, ownership, payments, refunds and authentication tests. Synthetic adapters keep provider fixtures distinct from live acceptance. |
| Traffic and latency | [Grafana k6](https://grafana.com/docs/k6/latest/using-k6/thresholds/) | Add realistic staging concurrency with error-rate and latency thresholds. Existing local HTTP/shared load scripts remain useful baselines. Choose endpoint budgets on documented hardware; do not infer a million-supplier capacity from a small browser run. |
| Running-web security | [OWASP ZAP baseline](https://www.zaproxy.org/docs/docker/baseline-scan/) | Review passive findings against staging. Authenticated/active scans require a dedicated environment and synthetic accounts. Do not send attack probes into live supplier systems or payment providers. |
| Code/dependency security | [Semgrep](https://docs.semgrep.dev/getting-started/quickstart), npm audit and source-secret checks | Existing CI runs dependency and secret checks. Add reviewed SAST rules, triage findings, and retain reports; dependency checks alone do not establish application security. |
| Installed Android/iOS acceptance | [Appium](https://appium.io/docs/en/latest/) plus physical-device review | Exercise the signed hybrid app, permissions, native/browser handoffs, second factor, password recovery and notification behaviour. Browser mobile emulation does not replace these checks. |
| Production detection | [Sentry](https://docs.sentry.io/platforms/javascript/data-management/) plus an independent uptime alert | Requires an operator-controlled project/DSN and actual alert recipients. Scrub request bodies, credentials, codes, tokens, personal information and AI content before sending events. Keep session replay disabled until privacy is reviewed. No new telemetry destination is enabled by this change. |

Docker, k6 and Semgrep were not available as Windows commands during this review. The table is a tool selection and rollout plan, not a claim that those scans or physical-device tests have run. The plugin directory was reviewed; no additional ChatGPT plugin was required or installed for implementation.

Before launch, retain evidence for a consenting goods and service supplier, actual verification/reset delivery, real payment-provider sandbox reconciliation, measured limits, independent alerts and an off-server restore. These remain separate from fixture success.

## Supplier security behaviour

Supplier Dashboard → Account & Settings → Two-factor authentication offers two optional methods:

1. **Authenticator app (recommended):** scan the QR code with Google Authenticator or another compatible TOTP app, or enter the setup key manually. Confirm a fresh six-digit code before activation. This uses authenticator codes, independently of Google OAuth sign-in or Google Workspace.
2. **Email security codes:** available only after the company inbox is verified and outgoing account mail is configured. Confirm an emailed code before activation. Email has lower assurance than a separately protected authenticator; see the [OWASP MFA guidance](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet).

Neither method is enabled automatically for existing suppliers. Enabling requires the current password and proof of the selected factor. The user receives ten recovery codes once and must save them privately. A recovery code works only once; only its digest is retained. Authenticator secrets and queued email codes are encrypted with the existing protected key ring.

The password step never issues a usable supplier dashboard session for an enabled account. Verification challenges expire after five minutes, allow at most five attempts, and use shared database-backed rate limits. Authenticator counters and recovery-code consumption are serialized across application instances. Resending email rotates the code without resetting attempts or extending the original expiry. Pending codes and failed guesses do not appear in application audit data.

Web and packaged-app sign-in use an HttpOnly temporary challenge cookie. The terminal connector completes the same factor before receiving its temporary setup token. Mobile device exchange delegates only an active verified approving session. There is no automatic email fallback for an authenticator-protected account.

Changing or disabling protection requires the current password and a valid existing factor or recovery code. Email management codes are bound to the selected action and current session. Security changes revoke other sessions, pending device approvals and terminal setup tokens. Password reset preserves the enabled second factor. Account deletion removes factor secrets and pending challenges while retaining minimal security audit events.

If email delivery is unavailable, the supplier can use a saved recovery code. Losing both the configured factor and recovery codes requires a separately verified support process; this feature does not create an unauthenticated recovery bypass.

## Operations

Authenticator codes require correct server time and the existing shared key ring. Email codes use the existing account-mail queue and verified SMTP configuration, with `AGENTIBE_ACCOUNT_MAIL_ENABLED=1` on both web and worker. SMTP verification alone does not prove receipt.

Schema compatibility version **5** is required. No new business table or data conversion is needed, but the version-5 receipt prevents a pre-MFA release from starting against a database containing protected supplier accounts. The migration is transactional and preserves existing records. Back up first, stop both old services, migrate using the new release, and start the matching new web and worker services. Do not delete the receipt or downgrade the database to bypass this guard. After migration, rollbacks must use an MFA-compatible release; a pre-MFA release is intentionally rejected.

The shared retention command also cleans expired supplier challenges and orphaned ownership pointers. The key ring and supplier security documents must be included in protected backups and restore drills.

Deploy the same reviewed release to web and worker. Rebuild installed mobile packages and the terminal installer when distributing the new sign-in flow. Do not paste passwords, QR setup keys, authenticator codes or recovery codes into support chats or test reports.

## Verification recorded for this change

- Core automated tests: **838 passed**, with **4 PHP-dependent tests skipped** because the PHP runtime is unavailable locally.
- PostgreSQL integration coverage: **275 distinct tests**. The full run initially exposed a stale schema-version expectation and an HTTP compatibility response issue; the affected configuration and MFA suites were corrected and rerun successfully (**18 + 11 passed**). The schema-upgrade suite also passed **7 tests**, including rejection of a pre-MFA runtime after upgrade.
- Contract tests: **18 passed**, **2 PHP-dependent skips**. Mobile policy/unit tests: **15 passed**.
- Production-server and mobile dependency audits: **0 reported vulnerabilities** after updating the mobile tar override to 8.2.3. Source/connector archive secret checks found no credential-like content in 1,299 tracked files. These checks do not certify all historical commits or external stores.
- Local HTTP smoke: **1,000 requests**, concurrency **16**, **0 errors**, p95 about **107 ms**. This exercised local public/runtime responses; it does not establish AI, transactional, supplier or production capacity.

All supplier MFA tests used synthetic accounts, an isolated temporary PostgreSQL cluster and a synthetic mail adapter. No real supplier was enrolled, no real email security code was sent, and no Ubuntu deployment or store publication was performed.

Browser acceptance: **502 distinct checks passed**, with **21 intentional app-role skips**, across Chromium, Firefox and WebKit, including desktop and phone layouts, packaged web assets, PWA and installed Chromium extensions. Initial Chromium/Firefox runs found seven supplier-security hover-contrast failures. After the scoped CSS fix, all nine supplier-security cases passed again in each of those browsers; WebKit passed its complete 150-case web suite. The combined evidence uses those successful targeted reruns rather than describing the original full runner as green. The verified aggregate is retained locally at `work/supplier-mfa-browser-verified-summary.json`.
