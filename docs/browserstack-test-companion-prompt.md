# Agentibe instructions for BrowserStack Test Companion

Use Test Companion in Local mode for the full buyer/supplier acceptance work. Attach this file and `docs/live-supplier-journey.md` as task context. Test Companion Cloud currently has a single-browser-profile limitation; do not claim to verify a two-account handoff from a single-profile task.

## Project context

Agentibe uses Node.js, PostgreSQL, Playwright and axe-core. Existing browser tests are under `mobile/web-acceptance`, `mobile/accessibility`, `mobile/pwa-acceptance` and `mobile/extension-acceptance`. Many existing regression tests deliberately mock API/provider responses. Those runs are fixture evidence, not live supplier evidence. The separately configured `mobile/browserstack-acceptance` suite is an anonymous live smoke test without mocked application APIs.

Use `mobile/playwright.browserstack.config.mjs` and the existing BrowserStack launcher for cloud smoke tests. It uses BrowserStack's documented direct Playwright connection without the optional SDK. Public origin defaults to https://agentibe.com. A phone viewport is layout emulation, not proof of a real phone run. Installed Android/iOS tests need their own built apps, device configuration and account entitlement.

## First task to paste into Test Companion

Inspect the approved source and existing tests. Prepare a test-coverage matrix for every supplier connection method exposed by Agentibe: WordPress plugin, WooCommerce, Shopify, BigCommerce, Adobe Commerce/Magento PaaS, existing API, Node/Express, Next.js, PHP/Laravel, FastAPI/Django, Spring, ASP.NET Core, catalogue feeds and frontend-only/unknown-backend guidance where applicable.

For each real connection, automate: registration → actual verification-email receipt → explicit verification → authorised website connection → exact known offer retrieval → final activation → buyer request/review/search → comparison → labelled test enquiry → supplier reply → persistence after sign-out/sign-in. Keep supplier and buyer sessions isolated. Validate item/variant identity, price, currency, price basis, source URL and missing terms against known test data.

Begin with the configured anonymous live smoke suite and the existing local fixture suites. List the owned staging stores, HTTPS service APIs, controlled inboxes and test accounts still required for authenticated integration testing. Mark those journeys blocked until these inputs exist; do not substitute demonstration offers or API mocks and report them as real integration passes.

## Execution and evidence rules

- Read the task's source files and test data only. Never inspect, upload or quote `.env*`, key rings, `.aws`, `.codex`, passwords, private mailbox contents, authentication storage or production data. Credentials must be entered privately through the configured provider mechanism and must not appear in source, logs, prompts or command arguments.
- Restrict the initial live suite to same-origin anonymous GET/HEAD. Do not enrol accounts, send messages, install supplier plugins, accept supplier/commission terms or activate connections until the relevant controlled environment and specific operation are configured/authorised. Preserve existing safeguards.
- Use local isolated fixtures for failure injection. Do not create outages on real supplier services. Use only approved payment sandboxes; no live charge, booking or purchase.
- Keep assertions strict. Do not turn a product failure into a pass by weakening expected data, skipping a failed step, changing production settings or enabling self-healing without review. Locator repairs and expected business outcomes are different changes.
- Keep screenshots, HAR, video, traces, console capture and extra telemetry disabled for authenticated work until data handling is reviewed. Initial cloud smoke is anonymous and minimises those captures. Provider-generated session metadata/command logs may still exist.
- Report passed, failed, blocked and not-run separately. Identify fixture, real platform sandbox and live evidence explicitly. Preserve initial failures and link targeted retests; no duplicate counting.
- Do not commit, push, deploy, purchase plans, invite users or change production approval flags as part of a test-generation task. Return proposed code changes and evidence for review.

## Operator setup still needed

Create/sign in to a BrowserStack account, enable BrowserStack AI, and sign in through the VS Code Test Companion panel. Automate credentials are a separate configuration: set `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` privately in the process environment or ignored `mobile/.env.browserstack.local`. Do not paste them into chat or commit them.

References: [VS Code installation](https://www.browserstack.com/docs/test-companion/get-started/installation-guide/vscode), [Cloud limits](https://www.browserstack.com/docs/test-companion/cloud/supported-features), [Playwright capabilities](https://www.browserstack.com/docs/automate/playwright/playwright-capabilities). BrowserStack session execution has not been completed without an authenticated account.
