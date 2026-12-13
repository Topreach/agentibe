# Chrome and Firefox Buyer/Seller extensions

Updated 13 December 2026. Four browser-specific test packages are generated from two role-specific source projects. No Chrome Web Store or Firefox Add-ons publication is claimed.

## Packages and installation

| Role | Chrome / Edge ZIP | Firefox ZIP |
|---|---|---|
| Buyer Bot | `public/downloads/agentibe-buyer-chrome-extension.zip` | `public/downloads/agentibe-buyer-firefox-extension.zip` |
| Seller Bot | `public/downloads/agentibe-seller-chrome-extension.zip` | `public/downloads/agentibe-seller-firefox-extension.zip` |

Build with `npm run extensions:build`. Unpacked builds appear in `extensions/dist/<browser>/<role>`. Those directories are generated and ignored by Git. The older `agentibe-buyer-extension.zip` and seller equivalent remain Chrome-compatible aliases.

Chrome/Edge: open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose Load unpacked, then select the role's Chrome folder. Firefox 142+: open `about:debugging#/runtime/this-firefox`, select Load Temporary Add-on, then select `manifest.json` in the role's Firefox folder. A Firefox temporary installation is removed on browser restart; permanent distribution requires Mozilla signing. Chrome ZIPs are development packages, not store-signed CRXs.

The website `/apps` links to both browser families after the backend/static release is deployed.

## Buyer Bot

The popup accepts a buying request and opens the existing Buyer Bot in a normal browser tab. The request is passed in a URL fragment, not a query string. The extension is a quick-entry companion, not a second independent catalogue/AI backend. Buyer account sign-in remains on Agentibe. It does not read other websites, browsing history or payment data and has no content script or broad host permission.

## Seller Bot

1. Sign in with the company email on Agentibe.
2. Open `/supplier/devices` and create a one-time code, valid for five minutes.
3. Open Seller Bot, confirm the Agentibe address (defaults to `https://agentibe.com`), enter the code and allow access to that specific origin when the browser asks.
4. The extension receives a read-only `seller.alerts.read` device token. Open dashboard to reply/manage business; no catalogue credentials, private payment setup or write permissions are granted to the extension.

Alerts are polled approximately every minute while the browser is running, subject to browser scheduling and OS notification permissions. A badge and recent inbox remain available when system notifications are blocked. It is not guaranteed instant push or background operation after the browser is closed. Disconnect and dashboard revocation stop access; changing the supplier password invalidates device authorisation. In-flight old responses must not restore a disconnected device.

## PostgreSQL release blocker resolved

Previously the extension device routes were local/SQLite-only, and the shared runtime rejected them. `SharedExtensionDevices` now handles the same URLs before the shared-runtime fallback boundary:

- Owner session: `GET /api/devices`, `POST /api/devices/pairing`, `POST /api/devices/revoke`.
- Extension: `POST /api/devices/pair`, `GET /api/devices/alerts`, `POST /api/devices/disconnect`.

It uses existing PostgreSQL shared documents/rate-limit tables, so no new schema version is required. Codes are one-use with transaction locking, previous codes are replaced, and only hashed codes/tokens are stored. Device records are supplier scoped; responses project notification fields only. Revocation, expiry, password changes and account restrictions are checked on use. Expired disposable device state is included in the existing bounded retention command.

Chromium origins bind to a 32-character extension ID. Firefox has a stable add-on ID and a separate per-installation `moz-extension://<uuid>` origin. Both are checked; arbitrary web-page origins are rejected. CORS reflects only valid extension origins, never `*`; the token and paired origin must still match. Origin checks do not constitute cryptographic attestation of a published store extension.

Supplier management requires the normal supplier session and same-origin checks. Public requests do not gain seller access by sending a Firefox/Chrome origin or ID. Explicit permission and the owner's pairing code are required. Buyers do not acquire seller device permissions.

## Browser packaging

Chrome uses a Manifest V3 background service worker. Firefox uses its supported Manifest V3 background script. Code prefers the Promise-based `browser` namespace where available and otherwise uses modern Chrome APIs. Firefox manifests include unique role IDs, minimum Firefox 142 and declared data-transmission categories. Buyer request text is declared as search terms; seller pairing/account alerts declare authentication, identifying and communications data. Review store privacy disclosures against any future capability changes.

No remote extension JavaScript, trackers, content scripts, private configuration or account databases are included. Host permission is optional and requested for the seller's chosen Agentibe origin, not all sites at installation. The current optional HTTPS pattern permits explicit authorised staging origins; it is not blanket install-time access.

## Verification and outstanding release work

- Shared PostgreSQL tests exercise both identities, one-use races, expiry, password change, tenant isolation, revocation, Firefox preflight and blocked web origins; the real shared HTTP handler is used.
- Both Firefox packages pass `web-ext lint` with zero errors/warnings and were installed in real headless Firefox using temporary test profiles.
- Actual unpacked Chrome extensions were loaded in a separate Chromium profile. Buyer prompt handoff, separate IDs, production default origin, invalid-origin errors and the Seller pairing screen passed without JavaScript errors. Agentibe navigation was mocked locally; no live seller account or external supplier was used.
- Final application regression: 644 passed, zero failed, four existing PHP-runtime-dependent skips. The targeted PostgreSQL extension/retention/lifecycle suites passed 19 tests.
- JavaScript regression tests exercise Chrome and Firefox API namespaces, first-alert deduplication, expired token handling and disconnect during an in-flight fetch.
- Physical iPhone Expo testing, browser permission prompts, real browser notification delivery and published-store installation remain distinct device/release checks. Signed store packages require publisher accounts, privacy declarations, review and approval; they cannot be supplied by configuration placeholders.

Deploy the new shared backend release before pairing these Seller packages with production. Existing credentials remain untouched; create a new extension pairing rather than importing SQLite tokens.

Sources checked 13 December 2026: [Chrome cross-origin requests](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests), [Mozilla background differences](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/background), [Firefox identity/data permissions](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings).
