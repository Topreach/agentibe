# Agentibe — Public website and application v0.8.0

10 November 2026

Run npm start, then visit http://127.0.0.1:4173. Restart the server if a previous version is still running.

The root website is now a separate professional showcase, implemented in public/showcase.html and public/showcase.css. It explains the product, buyer–Agentibe–supplier flow, supplier value and platform choices. The website is distinct from the application workspace at /commerce. Phone, companion and extension previews retain their separate routes.

The platform section links to a real credential-free extension development ZIP; extract it and Load unpacked using Chrome/Edge developer mode. Native desktop installer, Google Play and App Store releases are clearly marked coming soon and disabled. No invented store links, reviews, participant counts or live integrations are shown. Illustrative interface panels are labeled product concepts.

Routes: / (showcase), /commerce (interactive app), /mobile, /companion, /extension-preview, /display-checks (development views). Admin remains /admin-preview and is not production authenticated.

51 automated tests pass, including separation of showcase/application and binary download integrity. Browser appearance is not visually certified; earlier Chrome verification attempts timed out. Native apps, extension store publication and live services remain unfinished.

## Previous development notes (historical)

# Separate device views — v0.7.0

See [Display Surfaces](docs/Display-Surfaces.md). Run npm start and open /display-checks to inspect the website, phone, companion and extension separately. 50 automated tests pass; browser visual checks timed out and are not certified.

# Agentibe — Development workspace

Version 0.6.0 · 10 November 2026

## Run in VS Code

In this folder run npm start, then open http://127.0.0.1:4173. Restart an older running server first. Node.js 22+ is required. No package installation or credentials are needed for local development. Run npm test for all 49 checks.

## Current application

The default website now uses editable public/app.html, public/app.css and public/app.js directly. It includes the home page, buyer brief (local/foreign, category, quantity and purchase type), explicit sample comparisons, supplier-specific review placeholders, private session order plan, supplier API guidance and help. Sample offers only appear when explicitly requested. Search calls POST /api/search and honestly returns no connected sources; it does not substitute samples for live results. Supplier setup calls POST /api/supplier-setup and returns a disabled connection draft, not a registered account. These credential-free development endpoints have JSON size/content checks and cross-origin protection. They are not production authenticated services.

Guest plans/preferences use session storage and expire with the browser session. No outgoing enquiry or purchase is executed. Google sign-in, support case submission, real payment and admin operations remain disabled/unconnected. Language selection currently saves a preference with an English interface fallback; complete translations and location-based language suggestion remain future work.

## Website, extension and app

- Website: responsive layout at the local address above.
- Browser extension: in Chrome or Edge open Extensions, enable Developer mode, choose Load unpacked and select this project's extension folder. No browsing permissions or page-reading scripts are requested. The popup uses the same interface; live server requests are explicitly unavailable in this extension build. Store publishing and browser certification have not occurred.
- Installable web app: manifest and service worker included. Use the browser's install/Add to Home Screen option where supported. Deployment requires HTTPS (localhost works for development). The worker caches only the public shell, never API responses or admin data. Native Android/iOS packages and app-store releases are not implemented.
- Admin: /admin-preview remains a fictional operations design, separate from the website navigation. It is NOT an authenticated production admin console.

## Source map

public/: website UI and installable shell. extension/: current extension snapshot; copy UI changes there when rebuilding. scripts/dev-server.mjs: localhost application routes. backend/: existing retrieval, supplier drivers, setup and internal account services. test/: route/API tests. docs/: research and product decisions. design-source/: previous mockup source.

## Verification and remaining work

49 automated tests pass, including backend and direct request-handler tests. Frontend script syntax checked; browser rendering and extension installation have not been inspected in this environment. Supplier drivers are not yet wired to a durable server registry; search currently runs with no configured drivers. No paid AI request was made. Next: authenticated supplier onboarding/registry, live authorized search presentation, staff authentication, verified order events, buyer account/reviews/support and provider-backed supplier commission collection/payouts.

## Earlier handoff notes (historical)

# Agentibe — VS Code development workspace

Packaged 9 November 2026 · Workspace v0.5.0

## Open and run

1. Extract the ZIP if you downloaded it.
2. In VS Code choose File → Open Folder and select Agentibe-VSCode, or open Agentibe.code-workspace.
3. Install Node.js 22 or newer if it is not already available.
4. Open Terminal → New Terminal and run npm start.
5. Open http://127.0.0.1:4173 in your browser. Choose Buying & supplying or Admin preview.

No npm install, API key or database is needed for the sample previews. Stop with Ctrl+C. Run npm test to check the backend and preview server; npm run demo runs the fictional retrieval example. VS Code also has Agentibe start/test tasks under Terminal → Run Task.

## Project map

- public/index.html: development entry page joining both previews.
- public/commerce.html: exported, standalone buyer/supplier prototype with device layouts.
- public/admin.html: exported admin prototype including settings and withdrawal previews.
- design-source/: editable source fragments of both designs, preserved separately from the exported runtime. Exported pages include a standalone state bridge and icon/runtime assets; changing a source fragment does not automatically rebuild its exported page. Edit public pages for immediate preview changes, or retain the runtime while replacing the matching fragment during a rebuild.
- backend/src/: requirement extraction, category comparison, supplier API adapters, onboarding and internal supplier account/review/commission/case services.
- backend/test/ and test/: automated checks.
- scripts/dev-server.mjs: localhost-only, allowlisted static preview server.
- docs/: research register and specifications. Historical links to agentify-retrieval refer to the code now under backend/; documents preserve research-stage history, not proof of complete implementation.
- .vscode/: launch/test tasks; no required editor extensions.

## What combined means

The interfaces, backend modules and specifications now share one portable folder and launch entry. The visual screens still use sample data; they are not wired to the backend services. The admin-preview route is deliberately accessible locally and is NOT a production private admin portal. Do not expose this development server as a live commerce service.

Buyer search may remain guest-accessible. Optional Google sign-in, buyer transaction records, support and review invitations are specified but not integrated. Supplier-specific public review summaries and purchase/completion checks exist internally. Suppliers pay commission; rates and collection terms remain undecided. No live payment provider, SMTP, payout service or production staff authentication is included. Laptop, extension and phone buttons simulate layouts; this package is not a native app or installable extension.

Some standalone UI runtime/icon assets load from external CDNs, so the full visual experience needs internet access. No supplier or payment requests are made by the previews. Prototype state is local browser state and must not contain secrets.

## Optional backend AI use

Only after intentionally configuring AI access, copy .env.example to .env.local in this project root and configure your own server-side key, or provide OPENAI_API_KEY in your environment. No credentials were copied into this package. Preview and tests do not use the AI service. A deliberate CLI --brief request can use a paid external API. Never put secrets in public/, design-source/ or source control.

## Next production work

Replace sample UI state with authenticated application endpoints; add invite-only admin authentication/permissions, supplier ownership verification and secure credential intake; connect authorized supplier APIs; implement verified order/payment events, buyer accounts and support; then build provider-backed commission collection and reconciled payouts. The internal trusted actor objects are not an authentication system. JSON account persistence is for single-process development, not production financial storage.

## Verification

The package includes 44 backend tests and one preview-handler test. All 45 tests pass. A network-based localhost test was blocked by the execution environment; route behavior was verified directly through the server handler. Browser appearance has not been visually inspected during this packaging step. No deployment, live supplier connection, email or money movement occurred.

## Brand update — 10 November 2026

The product name is Agentibe; the selected domain is agentibe.com (purchase/ownership not verified). Earlier Agentify files outside this package are historical. Lowercase agentify protocol paths, internal identifiers and browser storage keys are retained for compatibility; they are not the public brand. The newer app.html/app.css/app.js files are work in progress and are not yet the default launched interface. This handoff retains the tested standalone screens.

## Homepage refinement — v0.9.0

The public homepage now uses a product-led centered hero, Product/Platforms menus and an interactive three-tab buying demonstration with keyboard navigation. Inspired by the structure reviewed at https://www.grammarly.com/ on 10 November 2026; Agentibe copy and interface illustrations are original. No Grammarly assets, adoption figures or security promises copied. All 51 existing checks pass; homepage script syntax and ARIA targets checked. Actual browser rendering remains unverified. Restart npm start and refresh the root homepage.


## Private administration and configuration

On a fresh checkout run `npm ci` before `npm start`. Visit `/admin/login`; create an admin locally with `node scripts/admin-account.mjs your-admin-email@example.com` (hidden password prompt). See [admin workspace](docs/admin-workspace.md) and [configuration centre](docs/admin-configuration.md). The admin Configuration area manages Google buyer login, encrypted SMTP settings and email templates. Automatic email dispatch and live payments remain disabled. Never include `work/` databases, vault keys or `.env.local` in source sharing.


## Buyer and Seller apps

Visit `/apps` for separate Buyer/Seller browser extension downloads and phone installation. Buyer mobile: `/buyer/mobile`; Seller mobile: `/supplier/mobile`. Pair seller browser alerts at `/supplier/devices`. See [role app guide](docs/buyer-seller-apps.md). Phone versions are installable web apps; native store releases and closed-phone push remain future work.
