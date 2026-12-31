# Anonymous live smoke tester

Install this dedicated tool outside the running application release. Node 22.16+ is required. It uses pinned Playwright and axe-core versions; it does not require database, admin, mail or AI credentials.

```sh
npm ci --ignore-scripts
npx --no-install playwright install --with-deps chromium
node check.mjs --origin https://agentibe.com --output agentibe-live-report.json
```

The default run visits 19 public pages at desktop and 320-pixel phone widths. It checks rendering, JavaScript error types, accessible headings, automated WCAG findings, horizontal overflow and completed broken local images. It also checks public health/readiness, anonymous refusal at two private API endpoints, and video byte-range delivery. `--quick` uses four pages and one desktop viewport for a small preliminary check. HTTP is accepted only for explicit loopback development testing with `--allow-local`.

Each page prints progress. Accessibility analysis has a 20-second bound. A private JSON checkpoint is saved after each page, with `complete: false` and `status: in_progress` until the run finishes. Do not treat a partial report as a pass.

All browser requests are restricted to same-origin GET/HEAD. Other methods, third-party requests, service workers, automatic full-video loading and downloads are blocked. The direct probes use only fixed GET paths and never follow redirects. No account login, form submission, supplier activation, AI prompt, payment, email or stress test is performed.

The JSON report deliberately excludes credentials, environment files, cookies, response bodies, HTML, screenshots, console contents and raw exception messages. Accessibility results contain rule IDs and CSS selectors from anonymous public pages. Review the report before sharing it. It records whether production approval is still false, without changing that flag.

Exit 0 means these smoke checks passed, exit 1 means the saved report contains action-required results, and exit 2 means the tool could not start or save the report. A failed browser launch is recorded when its dependencies can be imported. Installation/browser download errors must be resolved separately.

Cloudflare challenges, redirecting hostnames, intentionally disabled endpoints and unfinished configuration can produce action-required results. Inspect the evidence; do not bypass security controls to make a test green. Automated axe checks do not establish complete accessibility compliance. Missing native-device, authenticated dashboard, real supplier, email, OAuth, payment and AI acceptance remain separate from this anonymous report.

Verified against `https://agentibe.com` on 2026-12-31: **43 checks passed** (19 pages × 2 viewports, plus 5 endpoint/media checks). An initial tester assumption that the first `h1` must be visible produced false positives on responsive account pages; the corrected rule waits for a visible `h1` or `h2` inside `main`, then checks heading count and accessibility separately. The original and corrected reports are retained locally. The endpoint still reported production approval as false; this smoke result is not a launch approval.
