# Application and connection quality checks

This review adds reproducible checks to the existing application, browser and PostgreSQL suites. Test success applies to the tested environment and scenarios; it does not certify every supplier, arbitrary buyer request or production deployment.

## Tools

| Tool | Coverage |
| --- | --- |
| Node test runner | Business rules, accounts, tenant boundaries, queues, mail, payments and connector fixtures |
| Playwright | Chromium, Firefox and WebKit; buyer, supplier, admin, mobile web packages, PWA and installed Chromium extensions |
| axe-core | Automated accessibility checks in browser journeys |
| fast-check | 4,500 generated cases for private destinations, credentials, cross-origin requests, mixed DNS results, normalized prices and unknown quotation prices |
| AJV | Supplier request/response schema conformance, combined with actual adapter normalization |
| Retire.js | Known vulnerable JavaScript libraries in public browser assets; downloads advisory metadata without uploading application code |
| npm audit | Reported dependency vulnerabilities in both server and mobile trees |
| CycloneDX | Server and mobile dependency inventories; an inventory is not itself a vulnerability scan |
| PostgreSQL 16 | Isolated database integration tests with separate schemas and synthetic accounts |
| Portable PHP 8.4.29 | Executes WordPress/PHP connector fixtures that were previously skipped on this workstation |

Tool references: [fast-check](https://fast-check.dev/docs/introduction), [Retire.js](https://github.com/RetireJS/retire.js), [CycloneDX npm](https://github.com/CycloneDX/cyclonedx-node-npm), [official PHP Windows downloads](https://www.php.net/downloads.php?os=windows&version=8.4).

These tools supplement AI-assisted test design with repeatable assertions. They do not send repository contents to third-party AI testing services.

## Repeat the checks

```sh
npm ci --ignore-scripts
npm --prefix mobile ci --ignore-scripts
npm run test:quality
npm run test:quality -- --browsers
```

The browser option first builds both mobile web packages. Install the required Playwright browsers with `npm --prefix mobile exec -- playwright install chromium firefox webkit` when they are absent. System browser dependencies may also be required on Linux.

Reports and logs are written to ignored `work/quality-review/`. A failed subprocess makes the runner fail while preserving results from independent checks. Skipped application, contract or mobile unit tests make the gate incomplete; intentional browser tests for the opposite app role are reported separately. The runner never silently enables mail, payments, push or supplier activation.

On Windows, the runner uses `work/tools/php/php.exe` when present, unless `AGENTIBE_PHP_BINARY` explicitly selects another runtime. The verified portable installation is local and is not committed. CI already provisions PHP and SQLite for the application/contract suites.

PostgreSQL integration runs separately with `npm run test:shared`. It requires `AGENTIBE_TEST_PG_URL` pointing to an isolated loopback database on a high port. Do not use production credentials or data. The existing `shared-runtime.yml` workflow provisions its own PostgreSQL service.

The new `quality-security.yml` workflow runs dependency/library scans and generates inventories on pushes, pull requests, manual dispatch and weekly. It retains evidence for 14 days. It has not run on GitHub until the change is pushed.

## Defects addressed

- Fixed packaged buyer/supplier startup: a localization helper attempted to set an attribute on `document` when updating the title, throwing before application initialization finished. It now updates the title element. Packaged-app browser tests also assert that no runtime JavaScript errors occurred, preventing empty shells from passing axe checks.
- Fixed app-download header wrapping at narrow widths, where the language selector compressed the wordmark.
- Strengthened homepage video failure handling with a body-free availability check after the visitor presses Play, while calling playback within the user gesture. A failed delivery now exposes the transcript and role links even when a browser does not emit the expected media error event.
- Split source-video resolution validation from browser output dimensions. A new MP4 metadata test verifies the actual 1920×1080 track; browser checks verify playback, seeking, duration, captions and a nonzero frame. Local Windows WebKit returned display-sized frames. Real Safari/iPhone video acceptance remains required; [Playwright documents platform-dependent media capabilities](https://playwright.dev/docs/browsers#webkit).
- Applied compatible updates for four moderate mobile development dependency findings. Re-scan results belong to the dated local evidence.
- Refreshed the source inventory after reviewing earlier localization and related changes; capability claims were preserved.

## Connection acceptance boundaries

| Connection or subsystem | Automated evidence | Still requires external acceptance |
| --- | --- | --- |
| Shopify, WooCommerce, BigCommerce, Adobe | Adapter fixtures, transport/error handling and normalization | Authorized real store, published catalogue, current permissions, correct variants/prices/images |
| WordPress plugin | PHP fixture execution, pairing/revision and HTTP lifecycle tests | Actual supported WordPress/WooCommerce installation, plugin upload, HTTPS pairing and activation |
| Existing/custom API and Node installer | Contract/schema tests, local HTTP, installation/MFA and lifecycle fixtures | Actual supplier backend mapping and successful production-hosted probe |
| PHP/Laravel and other language templates | Shared contract and available runtime fixtures | Real framework deployment, database mapping, dependencies and provider-specific hosting |
| Buyer discovery/comparison | Synthetic ranking, bounded results, failure isolation and browser journeys | Relevant real goods and service suppliers, source-backed result quality, provider availability |
| Email, OAuth, payments and push | Local synthetic adapters and database queues | Real inbox receipt, deployed OAuth redirects, payment sandbox reconciliation and device delivery |
| Mobile apps | Built web assets, policy/unit and browser accessibility tests | Signed Android/iOS app testing on physical devices and store review |
| Ubuntu operations | Local tests only | Deployed release identity, HTTPS, worker configuration, alerts, measured capacity, off-server restore and rollback drill |

## Real-model blocker

The bounded 12-scenario buyer acceptance run was attempted using the application's existing configured credential. The provider returned HTTP 401. All 12 cases are blocked; none are counted as passed. No supplier was contacted and no order was placed. Configure a valid credential privately before repeating `npm run buyer:acceptance -- --live` in the intended environment.

## Final local execution evidence

- Application: **862 passed, zero skipped** (includes the six generated-input properties).
- Generated input cases: **4,500**; these are cases within the application suite, not 4,500 additional test files.
- Connector conformance: **20 passed, zero skipped**, including actual PHP/WordPress fixture execution.
- Mobile unit/policy: **17 passed**; both mobile web packages rebuilt successfully.
- PostgreSQL: **275 passed**, zero skipped; **49** temporary schemas cleaned. Disposable database stopped after testing.
- Browser evidence: **565 distinct applicable cases verified**, with **21 intentional opposite-role skips**, across Chromium, Firefox and WebKit. This includes web dashboards, mobile packages, PWA and installed Chromium extensions.
- The initial browser matrix was not green. Chromium had one narrow-header failure and four packaged-startup failures; scoped fixes passed the branding and full packaged-app retests. Firefox had one multi-page branding timeout, which passed unchanged on targeted retest; this remains a timing flake, not a claimed product repair. Successful targeted reruns are combined with unaffected original passes without counting duplicates.
- WebKit initially had five overview-video failures: three unavailable-video notices and two phone-width assertions. The failure handler was strengthened, and the resolution check was separated as described above. All **18** focused playback/failure tests then passed across the three engines and three screen sizes. The original failed reports remain retained; no assertion is represented as having passed unchanged when it was corrected.
- All **11** quality-runner steps passed. Server and mobile dependency audits: **zero reported vulnerabilities**. Retire.js: no known vulnerable browser libraries reported. SBOMs generated for both dependency trees.
- Local HTTP check: **1,000 requests at concurrency 16, zero errors**. This does not measure authenticated supplier/AI or production capacity.
- Real AI: **12 blocked, zero passed** because the configured local credential returned HTTP 401.

Detailed evidence is retained locally at `work/quality-review/final-evidence.json`, alongside logs, retest JSON and dependency inventories. These are local results; no GitHub push, Ubuntu deployment, store publication, real supplier activation or payment was performed.
