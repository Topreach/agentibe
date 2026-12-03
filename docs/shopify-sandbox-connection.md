# Agentibe Shopify sandbox connection guide

Prepared: 2026-11-16. Status: account/store setup pending. No Shopify store, app or credential was created by preparing this guide.

## 1. Create an owned developer store

Sign in to the [Shopify Dev Dashboard](https://dev.shopify.com/). Use **Stores → Create store → Dev**, choose a store name and a development configuration, and open its admin. A Partner account or appropriate developer permissions are required. Follow Shopify's current [developer-store instructions](https://shopify.dev/docs/apps/build/stores/development-stores).

Use generated test data where available, or add your own clearly labelled test products. Shopify CLI also supports generated demo data through the documented `--demo-data` flag. Do not open a paid production store merely to follow this test guide. Account access, account terms and any external charges remain under your control.

## 2. Resolve the Agentibe company-email prerequisite

Agentibe currently requires supplier signup with a company email matching the submitted company website domain. A merchant's `name@company.com` does **not** match `store.myshopify.com`.

Use your owned main company website and matching company email to create the Agentibe supplier account, then add the owned Shopify developer store as a separate website in that dashboard. The API configuration for that store must use the approved matching Shopify API hostname. Each website requires its own assessment, configuration and ownership/authorisation evidence.

If you do not have a company domain/mailbox, the complete normal supplier-signup flow remains blocked under the current rule. Do not invent a mailbox, claim ownership of Shopify's domain or weaken email checks to pass a test. Isolated automated fixtures can still test the integration, but do not establish successful real onboarding. A future ownership-verification workflow for hosted storefront domains is a separate product improvement.

## 3. Set up Storefront access

In your Shopify admin, use the **Headless sales channel** to create/manage the test storefront and its Storefront API access. Follow the current [Shopify headless documentation](https://shopify.dev/docs/storefronts/headless/overview).

Agentibe's existing server-side Shopify adapter expects a **private Storefront token**, supplied using the private Storefront header. A public Storefront token or Admin API token is not interchangeable with that configuration. Keep the private token out of browser code, chat messages, screenshots, repositories and ordinary setup profile fields. Enter it only through the supplier dashboard's secure credential entry.

Publish the intended test products to the relevant storefront and ensure useful product-page URLs are available. The current Agentibe adapter skips products without `onlineStoreUrl`; confirm this field before diagnosing missing results as a query failure. Keep the currently configured API version pinned; the present setup draft uses `2026-10`.

## 4. Prepare known test cases

Create or identify five cases: broad category search, an exact variant with distinct options, unavailable/unpublished item, optional product video and a product missing warranty/delivery information. For video, use a short file or supported external video you have permission to use, and confirm it is visible through the API. Test data is not real commercial inventory.

Save expected identities, variants, prices/currency/basis, availability and source links in your private pilot evidence. Do not expect Agentibe to infer unpublished information or query all products at once.

## 5. Connect through the real dashboard

Add the owned store website, confirm the actual platform is Shopify, review its detected business information and accept the current applicable commission terms. Configure the shop API hostname/version and store the private token through secure credential management. Run a read-only sample search, review fields and media permission, then request operator pilot review.

The operator approves and activates only the read-only pilot. Configuration changes require renewed checks. No real supplier activation, paid checkout or live collection is performed by this guide.

## 6. Run buyer checks and collect evidence

Use the actual Buyer Bot and the existing pilot tool. Verify variant identity, stock, real CDN image decoding, optional video links and missing-field notices. Inspect source-backed answers for relevant evidence and unknown handling. Inspect the cost matrix without treating unconfirmed charges as zero.

Use known-positive searches in the automated probe; current review requires every included scenario to return an offer. Record correct zero-result/unavailable tests separately as manual evidence. Read-only mode must reject checkout/referral/booking handoffs. Order attribution is a separate authorised sandbox stage with its own reporting integration.

## Local service test progress

The application now has an additional isolated HTTP integration test spanning dedicated credential storage, read-only connection health test, operator request/approval/activation, category routing, real buyer search endpoint, offer-owned image endpoint, grounded evidence endpoint, denied cross-session access, denied read-only handoff, supplier authentication failure alert and operator pause.

The service fixture initially lacked explicit service-group routing metadata; adding its declared app-development groups made the production routing rules select the correct connection. This is a test-configuration finding, not proof of real supplier classification accuracy.

Temporary databases and loopback servers were used. The local-only transport and answer selector were injected for the test; no public HTTPS transport or live OpenAI request was used. The test starts after the supplier's saved profile/configuration exists, so it does not claim to verify real signup or Google authentication.

The final full regression suite passes **235 tests**, including two new whole-application service HTTP tests. The real Shopify developer-store and public HTTPS staging checks remain pending. No live supplier records, orders or funds were changed.

## Next input

Provide the developer store's public `myshopify.com` address once created, and confirm whether a matching main company website/mailbox account is available for Agentibe signup. Keep the API token in the dashboard. The pending account-setup question determines whether to begin with Dev Dashboard creation or an existing store.
