# Agentibe Buyer and Seller clients

Implemented 16 November 2026. Open `/apps` for the role-specific downloads and phone installation instructions.

## Four distinct entry points

| Product | Entry point | Working behaviour |
|---|---|---|
| Agentibe Buyer browser extension | `/downloads/agentibe-buyer-extension.zip` | Its own name, icon and popup. Start a buying request, then hand the draft to `/buy` for the existing Buyer Bot conversation, pictures, refinement and search. No automatic supplier search is triggered by the popup. |
| Agentibe Seller browser extension | `/downloads/agentibe-seller-extension.zip` | Its own name, icon, popup, background worker, unread badge and account notification feed. Connect with a one-time seller code, view recent alerts, open the supplier dashboard and disconnect. |
| Agentibe Buyer phone app | `/buyer/mobile` | Separate installable web-app identity/icon, Buyer Bot, mobile navigation, buyer account login, request-draft preservation and private support at `/buyer/support`. |
| Agentibe Seller phone app | `/supplier/mobile` | Separate installable web-app identity/icon, protected supplier dashboard, mobile Overview/Enquiries/Alerts/Support navigation and foreground account alerts. |

These clients share the existing backend and records, while buyer and supplier sessions remain separate. Installing both roles does not merge accounts, grant supplier rights to a buyer or give a browser device any administration access.

## Install the extensions

1. Open `/apps` on the laptop and download the required role ZIP, or both.
2. Unzip it. In Chrome open `chrome://extensions`; in Edge open `edge://extensions`.
3. Enable Developer mode, choose **Load unpacked**, and select the unzipped folder containing `manifest.json`.
4. Pin the extension. In **Agentibe connection**, enter the Agentibe website origin. Local development defaults to `http://127.0.0.1:4173`.
5. Buyer: enter a request and choose **Continue in Buyer Bot**. The draft is transferred in a URL fragment, removed from the location after reading, and requires the buyer's normal submit/review actions. The extension does not read other websites or collect browsing history.
6. Seller: choose **Create a pairing code**, sign in with company email at `/supplier/devices`, generate a code and paste it in the Seller popup. Grant host permission for the chosen Agentibe site when the browser asks. The extension requests no automatic access to every website.

The source packages are under `extensions/buyer` and `extensions/seller`. Rebuild ZIPs with `python scripts/build-role-packages.py` (Python 3 is needed only for packaging). Ready-built downloads are already included. These are developer-loadable packages; Chrome Web Store/Edge Add-ons publication still requires publisher accounts, store IDs, listings and review. The older generic development ZIP remains for compatibility; `/apps` links to the new role packages.

## Seller alert security

- The pairing code is random, stored only as a hash, expires after five minutes, and is consumed once. Creating a new code invalidates the previous unused code. Pairing attempts are rate-limited.
- A paired browser receives a separate random token with **seller.alerts.read** scope. Its hash is stored server-side; the extension stores its local token, not the account password or catalogue API credentials. The token is bound to the extension ID, expires after 30 days and is revocable from `/supplier/devices`.
- A device can read its own supplier's recent account notifications and unread count. It cannot use the token to open private dashboard APIs, read the buyer's chat, change a catalogue, mark sales paid, collect commission or administer an account. The only device mutation is disconnecting itself.
- Password changes invalidate existing browser-device access. A web sign-out does not remove an explicitly paired device; the supplier can revoke it separately.
- CORS is limited to recognised extension-origin syntax on dedicated device routes. Pairing and alert tokens require HTTPS outside loopback development. Ordinary signed-in device-management writes retain same-origin checks.
- Up to 20 active browser devices can be paired. The account device list contains status, scope, expiry and last-use metadata, never the token value.

The Seller background worker polls about once per minute while the browser runs and restores its alarm after startup. The first sync seeds existing alerts; future new unread notices produce browser notifications. Empty initial inboxes do not lose the first later notification. Repeated polls do not duplicate alerts. Browser/OS notification policies, sleep and alarm scheduling affect timing; this is not instant push. Failed connections show a warning badge; expired/revoked tokens require reconnecting.

Alerts follow genuine existing notification records: authorised buyer enquiries when they are received, admin/support messages, API health changes and account events. The separate outstanding Buyer Bot enquiry/quotation-delivery bridge is not silently completed or bypassed by installing these clients. Private buyer demand is not automatically forwarded to every searched supplier.

## Install on a phone

Use an HTTPS Agentibe website reachable from the phone. The laptop's localhost address is not reachable as the phone's localhost.

- Android: open the required `/buyer/mobile` or `/supplier/mobile` page in Chrome/Edge and use **Install app** or the browser menu's **Add to Home screen** option.
- iPhone/iPad: open the required role page in Safari and choose **Share → Add to Home Screen**.
- Buyer and Seller have different manifest IDs, start URLs, scopes, PNG icon sets and app names. Login returns to the chosen role's mobile workspace; Google remains buyer-only. Buyer support has a mobile-scoped route.
- Static shell resources are available for offline fallback. API responses, supplier dashboards, financial records and authenticated mobile HTML are not cached. Current offers and alerts require a connection. Unsent buyer text drafts are preserved in the tab session; pictures must be reattached after a reload.

These first phone clients are installable web apps (PWAs), not published native APK/IPA packages. The Seller phone app checks account activity while open. Notifications when a phone app is closed require a separate Web Push/native push delivery integration, permission/subscription management and deployed HTTPS backend. No closed-phone push or App Store/Google Play release is claimed.

## Verification

- 211 full application regression tests passed after adding device, extension-worker and role-surface coverage.
- Security tests cover single-use/expired codes, hashed scoped tokens, extension-origin binding, rate limits, cross-account revocation, password-change invalidation and denial of dashboard access through device tokens.
- The Seller worker was tested for first-event delivery after an empty initial inbox, duplicate suppression, unread badge updates and revoked-token handling.
- Both real unpacked extensions loaded in a temporary Edge profile. The Buyer popup transferred a draft to an intercepted test website; the Seller popup and background alarm API loaded. No extension was installed into the user's normal browser profile, and no real desktop notification was sent.
- Isolated browser/backend checks covered Buyer/Seller mobile login returns, quick-request prefill, draft reload, different manifests, enquiry-to-alert records, pairing/revocation, offline fallback and absence of private API caching. Responsive checks passed at 1440, 768, 390 and 320 pixels without JavaScript errors or horizontal overflow; mobile picture paths were verified.
- No OpenAI calls, new provider keys, real supplier activation, customer messages or live payments were used for these checks.

Implementation references: [Chrome extension service workers and host permissions](https://developer.chrome.com/docs/extensions/get-started/tutorial/service-worker-events), [Chrome extension permissions](https://developer.chrome.com/docs/extensions/reference/api/), [distinct PWA manifest identities](https://developer.chrome.com/docs/capabilities/pwa-manifest-id), [PWA installation requirements](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).
