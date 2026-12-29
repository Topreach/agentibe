# Playwright application review — 29–30 December 2026

The browser test workspace is `mobile/`. `playwright` and `@playwright/test` were installed from npm's latest tag and pinned together at **1.66.1**. Matching Chromium, Firefox and WebKit binaries were installed.

## Final results

| Suite | Chromium | Firefox | WebKit |
|---|---:|---:|---:|
| Web, desktop/phone/narrow-phone | 138 passed | 138 passed | 138 passed |
| Packaged app interactions and accessibility | 15 passed | 15 passed | 15 passed |
| Real service-worker and offline behaviour | 1 passed | 1 passed | 1 passed |
| Installed extensions | 4 passed | Outside target | Outside target |

Total: **466 passed**, zero failures, zero flaky outcomes. There are 21 intentional role-specific skips across the packaged-app projects. The final root regression suite passed 836 tests with four PHP-dependent skips. All 15 mobile Node tests passed.

The deployed public-site smoke rerun passed 14 desktop/phone page checks: HTTP 200, one primary heading, no observed JavaScript errors and no horizontal overflow. An initial phone sign-in navigation timed out; that evidence is retained locally, and the controlled rerun completed all pages. These were anonymous GET-only checks with external requests and submissions blocked, not authenticated live acceptance.

Local evidence: `work/playwright-regression-final.log`, `work/playwright-root-final.log`, `work/playwright-mobile-unit-final.log`, and `work/playwright-deployed-public-smoke.json`. Detailed browser reports are under `mobile/test-results/` and `mobile/playwright-report/`. Hosted CI and the Ubuntu release revision were not verified by these local runs.

## Repeat the checks

From `mobile/`:

```sh
npm ci --ignore-scripts
npx playwright install chromium firefox webkit
npm run test:browsers
```

On Linux, use `npx playwright install --with-deps chromium firefox webkit` to install required OS libraries as well. GitHub's mobile workflow runs a separate browser job for each engine and retains HTML reports and failure traces for seven days.

For a focused rerun after building app assets:

```sh
node scripts/browser-regression.mjs --browsers chromium --suite web
node scripts/browser-regression.mjs --browsers firefox --suite mobile
npm run test:extensions
node scripts/browser-regression.mjs --suite pwa
```

From the repository root, `npm run test:browsers` builds the packaged web assets and runs the same matrix.

Reports are generated under `mobile/playwright-report/` and `mobile/test-results/`, both ignored by Git. `test-results/regression-summary.json` contains the result of the most recent matrix command. Browser-specific JSON reports, logs and retained failure traces remain separate.

## Coverage and fixes

- Public pages, homepage journeys, account forms and legal pages at desktop, phone and narrow-phone widths.
- Buyer conversation, reviewed requests, outage fallback, comparison of twelve results, broad-search coverage and property galleries.
- Admin and supplier dashboard sections, SMTP permission and unsaved-setting behaviour, supplier verification and operator privacy settings.
- Buyer recovery and email-confirmed buyer/supplier deletion, invalid links, password mismatch, policy gating, explicit confirmation and local account-state cleanup.
- Packaged app navigation, large text/RTL layouts, dialogs, favourites, recommendations and support accessibility.
- Installed buyer/seller Chromium extensions: real popup scripts, storage, unsafe-origin rejection, encoded buyer handoff and seller read-only refresh/disconnect. The buyer copy has a fixture-only discovery worker to expose its generated extension ID. No production extension permission or source changes are required.
- The actual PWA worker against a real HTTP fixture origin: JSON API requests, exclusion of private responses from cache, cached public assets, and buyer/supplier offline fallbacks after the fixture server is stopped.

The new account tests exposed and fixed a blank account screen when a token link changes only the fragment of the current URL. Password inputs now keep their own accessible name when a Show/Hide button is added. The former mobile support-ticket deletion test now checks the current email-confirmation endpoint.

WebKit's mobile checks also found lost focus after closing native alert, favourites and recommendation dialogs. Native navigation explicitly focuses the activated control, and buyer dialogs ignore the document body when choosing a focus-return target.

WebKit also exposed a fixture-interception issue: an active worker could bypass `page.route()` and reach the preview backend instead of the synthetic response. Mocked UI suites now block service workers, as recommended in [Playwright's network guidance](https://playwright.dev/docs/network). The independent PWA suite keeps the real worker enabled and stops its HTTP fixture origin to simulate an outage consistently across browser engines.

## Limits

These runs use isolated local servers and synthetic provider/account data. Dashboard and search UI fixtures do not replace real shared-runtime backend integration or provider acceptance. Extension tests use a local read-only device fixture, not production pairing. Role-specific skips are deliberate: buyer-only cases run in the buyer project, and seller-only cases run in the seller project.

Browser emulation and WebKit checks do not replace signed Android/iOS device tests or store review. No live supplier, payment, AI, Google-login or SMTP-delivery acceptance is claimed. The root suite separately reports PHP-dependent skips where PHP is unavailable.
