# Agentibe self-service connection dashboard

22 November 2026. Implemented in the local application and portable project.

## Connection paths

1. Platform API: Shopify, WooCommerce, BigCommerce and Adobe Commerce PaaS use their
   supported existing API path. Unconfigured Shopify opens actual private Storefront
   token instructions and a secure token field, without a terminal/support detour.
2. Existing API: selected website exposes endpoint, dedicated Bearer credential,
   assigned connection ID and compatibility-test flow. Current custom path requires
   Agentibe's compatible v2 response format; arbitrary APIs are not automatically mapped.
3. Install connector: ready WordPress plugin or Node/Next/Express terminal package.
   Installer credentials/source selection stay in their functioning setup flows.
   PHP/Python packages are explicitly still in development. Node snapshot limitations
   are stated; no new live database connector or service-builder backend is claimed.

The connection page uses three selectable cards, platform picks, an expanded matching
setup, website-scoped terms, independent API consent and the existing test/activation
steps. Overview/connection descriptions now match these choices. The guide URL serves
matching self-service instructions instead of the retired page. Routine connection
does not lead to a customer-care button; exceptional rate/security problems retain
their existing appropriate controls.

## Safety and behavior

Method selection saves guidance only for the selected website. Configured protocol
changes are guarded in the UI; existing server-side ownership, endpoint, credential,
permission and operator approval checks remain authoritative. An existing Shopify
configuration is not silently replaced by an installer or generic API selection.
Each form displays the selected website's commission agreement, not another site's
company-wide agreement. Secrets stay in the existing secure workflow and are not
prefilled into rendered HTML. No real supplier record or credential was edited here.

## Verification

385 full-application tests passed, zero failures/skips. Added behavioral checks for
fresh Shopify setup, existing-API fields, ready installer links, honest package status,
per-website modes, method-save scope, saved-protocol protection and website agreement.
Existing save/consent/error handling, tests and activation gates remain covered.
JavaScript syntax and portable archive bytes verified.

Visual browser verification remains pending. Browser automation host was unavailable;
native Chrome windows were minimized and the available wrapper could not capture them.
An isolated synthetic preview was prepared but not visually certified. Its temporary
server was stopped. No actual account sign-in or approval was performed through UI.

## Operational limits

This is self-service presentation over the existing working backend, not new native
OAuth app publication or a universal arbitrary-API mapper. It does not complete PHP/
Python installers, automatic live catalogue discovery or the deferred service builder.
Buyers still pay on supplier sites; live billing and supplier activation are unchanged.

Primary references checked 22 November 2026 for instructions:
- https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/manage-headless-channels
- https://developer.woocommerce.com/docs/apis/store-api/

Refresh Supplier dashboard → Websites & APIs to see the new choices.
