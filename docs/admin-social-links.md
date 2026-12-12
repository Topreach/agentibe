# Agentibe social links

Updated 13 December 2026.

## Admin setup

Open Admin > All settings > Social media & community. Enter the full public HTTPS profile URL for each Agentibe account, then save. Facebook, Instagram, LinkedIn, YouTube, X, TikTok, Threads and WhatsApp are supported. Homepage icons are always visible. A blank field leaves its homepage icon inactive; it stays hidden in the Buyer and Seller Bots. No social password, API key or account authorisation is required for these public links.

## Where links appear

- Homepage: all eight platform icons and names in the public footer, even before links are configured. A configured URL activates the corresponding icon; an unconfigured icon has no destination and is marked unavailable.
- Buyer Bot: compact icons under "Follow Agentibe" in the conversation sidebar. On phones, open the navigation menu.
- Seller welcome page: icons and names in the footer.
- Seller dashboard: compact icons at the bottom of the sidebar. On phones, open the supplier navigation menu and scroll if necessary.

Open or refresh a page after saving. Returning focus to an existing page also refreshes its public links, with a short request guard. Dynamic workspace/sidebar rendering reuses the current link data rather than making a request for every chat or dashboard update.

Each configured icon opens the saved public profile in a separate tab. These are Agentibe’s company profiles, separate from a supplier’s own social-profile preferences. Public links do not connect social accounts for posting, messages, reviews, analytics or account sign-in.

## Implementation and verification

A shared `company-social.js` component reads the existing public, credential-free `/api/public/social-links` endpoint. The homepage’s older text-only renderer has been replaced. Both frontend and backend validate HTTPS URLs against the platform’s official domains; unknown platforms, credential-bearing URLs and unsafe origins are rejected. Names are rendered as text, icons are local inline SVGs, and links have accessible names and safe external-link attributes. No social tracking widgets, external icon fonts or remote icon images are loaded.

The existing encrypted/admin-controlled configuration is unchanged. No database migration or new provider credential is required. Isolated browser tests save all eight links through the real configuration service and check the homepage, Buyer Bot, Seller welcome page and Seller dashboard on desktop/mobile. They also check blank settings, unsafe URLs and absence of JavaScript/HTTP errors. No external messages or social actions are sent.
