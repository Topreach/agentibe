# Favourite suppliers — Buyer Bot

Implemented 7 December 2026.

## Buyer journey

1. Open **Purchases & reviews** or a current supplier offer and choose **Save supplier to favourites**. A review is optional; the save action remains available after reviewing.
2. Open **Favourite suppliers** in the Buyer Bot navigation. On mobile, open the requests/history menu first.
3. Optionally save a personal nickname, such as “My electronics shop”.
4. Choose **Ask this supplier**, then describe the goods or services you need. The visible supplier banner remains until you choose **Compare other suppliers** or another favourite.
5. Full saved supplier names and nicknames can be recognised in a typed request. Ambiguous matches ask which business you mean. A single-word business name requires confirmation to avoid confusing a product brand or common word with a supplier.
6. Review the prepared buying brief and confirm search as usual. Search queries only the selected supplier’s currently authorised connections. Existing delivery/location/category requirements still apply.
7. Choose a returned offer to ask detailed questions. Existing offer focus retains the company, exact offer and variant. Missing specifications, availability or delivery terms are not invented.

Saving does not subscribe buyers to promotions, endorse a supplier or change comparison ranking. No supplier is contacted or payment initiated by saving a favourite. Buyers pay on supplier websites.

## Identity, persistence and scale

- Authenticated Buyer Bot accounts only; supplier/admin credentials do not grant access.
- Supplier identity comes from an owner-bound offer token or the buyer’s own order. Client-supplied business names, websites and supplier IDs cannot create arbitrary favourites.
- One favourite per buyer/supplier account, with an optional 80-character nickname. A company’s websites share its supplier identity.
- Maximum 200 saved suppliers per buyer; lists are bounded and primary-key indexed. Search checks one owned favourite directly.
- SQLite persistence in the existing buyer account database; PostgreSQL persistence in shared mode. PostgreSQL changes serialize on the buyer row to enforce the limit across servers.
- Explicit supplier routing queries that supplier’s connections directly; it does not scan or contact unrelated suppliers. Existing authorisation, health, category, deadlines, fan-out and offer-expiry protections remain.
- A selected supplier that cannot answer remains selected. No alternative search occurs without buyer action. Connection registration does not prove live stock or booking availability.
- Selection is conversation/device-local; saved suppliers and nicknames sync through the buyer account. Removal takes effect for subsequent searches on every device. Another device’s stale selection is rejected by the server.
- Removing a favourite leaves transaction records and reviews intact. Actual account deletion cascades favourites; requesting deletion alone does not erase them.

## Deployment

The website needs the backend/source update. Buyer mobile assets include the same interface and endpoint allowlist; installed native apps require a new bundle to display it. No new API key or external provider is required.

SQLite creates the new table on startup. Shared PostgreSQL uses schema version **2**; prepare the reviewed additive migration with `npm run shared:schema` before restarting shared-mode servers. The schema command must use the normal configured PostgreSQL environment. Do not switch storage modes as part of this feature deployment. Existing offline account import now preserves favourite suppliers and refuses conflicting records.

## Verification

Automated coverage includes account isolation, durable/deduplicated saves, nickname updates, deletion, 200-item limits, owner-bound offer/order evidence, cross-origin write rejection, supplier-only routing, no fallback when unavailable, two PostgreSQL pools/concurrent saves, offline import, shared migration guards, and mobile browser accessibility/ambiguous-name controls. No real purchase, supplier enquiry or production AI request is needed for these checks.

Verification checkpoint: 625 application tests, 12 mobile unit/security tests, 13 browser/accessibility tests passed (5 intentional opposite-role skips), plus 14 distinct PostgreSQL integration cases across favourites, import, schema and existing commerce. The latest interface assets were rebuilt for both mobile projects. Production data and provider credentials were not used; no server deployment or app-store publication was performed.
