# Agentibe supplier dashboard redesign

Implemented in `C:/Users/DELL/Agentify-VSCode`. Scope: local application; no hosting, real supplier activation, credential provisioning or payment activation.

## Navigation and visual system

Eight sidebar screens now sit in three groups:

- Operations: Overview, Enquiries & Quotations, Orders & Fulfilment, Buyer Reviews.
- Finance & Growth: Sales & Commission.
- Integration & Settings: Websites & APIs, Configuration, Support & Docs.

The top header contains a website switcher, source-derived connection status, notification bell/unread badge and company-account menu with profile/sign-out actions. Notifications open in a right-side modal drawer. Existing mobile Alerts navigation opens that drawer. The sidebar has a small-screen toggle.

The supplier workspace uses forest `#0F2E22`, canvas `#F8FAFC`, white cards, border `#E2E8F0` and lime `#B4F43E` primary emphasis. The existing buyer and public-site flows are retained. New asset routes are live locally; static service-worker shell version is bumped and includes the dashboard assets without caching private APIs.

## Screen changes

| Screen | Implemented presentation and interaction |
|---|---|
| Overview | Conditional setup banner, four metric cards, action feed, connected website management links and separate currencies. Thirty-day revenue explicitly describes gross paid totals before refunds. Search-appearance analytics show unavailable rather than an invented count. |
| Enquiries & Quotations | Needs Quote / Sent / Accepted-Paid / Expired tabs, master/detail request selection and existing quotation-draft form. Empty filters remain explicit. Quotation transmission is not implemented; draft saving is not presented as delivery. |
| Orders & Fulfilment | Search by order/item, status filter, data table and source-linked fulfilment drawer. Existing update form retained; optional carrier name is now validated/stored and displayed alongside tracking updates. Supplier completion reports remain distinct from independently verified completion. |
| Sales & Commission | Three summary cards and Ledger / Agreements / Estimator subviews. Existing schedules, agreement acceptance, historical sale-rate records, refund/collection records and calculator remain connected. A next statement is not invented. Agreement PDF generation is not implemented. |
| Buyer Reviews | Published rating summary, response rate from actual stored responses, existing reply/moderation form and a verified-purchase badge only when the stored flag is true. Order-linked review navigation is not added. |
| Websites & APIs | Website selection cards, four-step progress, source-derived statuses, API credential/test drawer and bounded read-only sample previews with source links. Media links appear only when existing media rights permit; automatic supplier-preview image embedding is not added. |
| Configuration | Company details, account/security anchors, private session expiry summaries, password-change form and attribution/reporting information. Session hashes/tokens are omitted. Signing-key provisioning remains operator-managed; no unsupported editable signing-secret/window controls are shown. |
| Support & Docs | Support workspace with new-request drawer, integration guides for Shopify/WooCommerce/universal services and expandable existing About Agentibe content. Existing case/query/reply workflows are retained. |

Website-scoped views include records with explicit website/connection/order links. Unassigned records remain visible in All Websites. Company agreements and support remain company-wide and are labelled accordingly; they are not silently assigned to a selected website.

## Locked-store category fallback

An authenticated supplier can declare products or services, platform and optional existing offering groups when public research is incomplete. The UI labels this information supplier-declared and review-required. It does not mark research complete, create website quotes, verify the business or activate a connection.

The declaration is saved server-side in the existing onboarding record, retained across normal draft saves and used as a distinct `supplier_declaration` commission source. Existing category-rate rules apply; no new rate percentages were invented. Current terms must be reviewed and accepted before API configuration/testing. Changing a declaration clears the old connection draft and invalidates publication for that website. Existing security-review blocks remain enforced. Services require a mapped custom/universal adapter. Completed research with category evidence takes precedence over fallback declarations.

The new action is supplier-only and uses the existing same-origin JSON protections. Client input cannot set verification, approval or actor identity. The endpoint checks the website belongs to the authenticated supplier's draft. It does not expose a public ownership-transfer or duplicate-registration bypass.

## Test results

Final full suite: **244 passed, zero failed**. Nine new tests cover category fallback/provenance, retained declaration, invalid inputs/security blocks, authenticated HTTP isolation, normal agreement/credential/read-only-test progression, session-token redaction, eight-menu navigation, website scoping, truthful status pills and separate-currency/unavailable-analytics presentation.

The protected-store HTTP test runs from declaration through acceptance, Shopify draft preparation, encrypted credential storage and a successful fixture-backed read-only search with sample previews. It confirms no commerce connection was activated and public research was not falsely completed. No real Shopify private token was used.

Local HTTP checks returned 200 for the page and both new assets with the updated content markers. JavaScript syntax checks pass. Browser automation reported “browser access host is unavailable”; therefore visual rendering, keyboard focus, responsive dimensions and drawer behaviour have **not** been browser-verified in this session. Those checks remain a release gate; source/HTTP tests are not a substitute for visual QA.

## How to review locally

Refresh the supplier dashboard with Ctrl+F5. Open Websites & APIs, select the Shopify sandbox and use the clearly labelled locked/password-protected website declaration if research is incomplete. Review/accept the resulting terms, configure the platform API, then use Credentials & read-only test. Enter the private token only in that password field. Pilot review and activation remain separate.

Review all eight screens and the website switcher on desktop/phone widths, check that forms retain their intended context, and verify notification read state, credential rotation/removal, order filtering/drawers and sign-out. Continue the existing preproduction gates before production release.

## Main files

`public/supplier-dashboard.js`, `public/supplier-dashboard.css`, `public/app.html`, `public/app.js`, `public/role-mobile.js`, `public/sw.js`, `backend/src/supplier-declaration.mjs`, `backend/src/onboarding-store.mjs`, `backend/src/commission-rates.mjs`, `backend/src/supplier-dashboard.mjs`, native driver health previews and `scripts/dev-server.mjs`.
