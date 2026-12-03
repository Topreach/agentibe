# Agentibe three-step supplier connection wizard

Revision: 2026-11-17. Implemented locally in `C:/Users/DELL/Agentify-VSCode`. Replaces the four-step Websites & APIs presentation; existing operator approval remains authoritative.

## Supplier-facing flow

**Add website → Connect securely → Test and activate**

The selected website stays in one workspace. A compact three-node stepper shows current/completed states; guarded steps remain disabled until their prerequisites exist. Company registration is still required before secure API management. Additional websites use the existing Add website control.

### 1. Add website

The active website is displayed with public platform/offering detection and an authorisation checkbox. Detection uses the existing website assessment, with explicit notice about public-text AI processing. A Shopify hostname can supply a platform hint, but is not treated as an ownership or access verification.

Private/password-protected sites can use the supplier-declared platform, offering type and primary category/group. Research-derived categories retain precedence. Researched sites can confirm a platform separately without replacing sourced categories. Declared information remains review-required; public research is not marked completed.

Re-confirming unchanged declarations/platforms preserves working configuration. Changed platform or scope invalidates that website's old setup/publication as appropriate. Security-blocked assessments require operator resolution.

### 2. Connect securely

The left column shows the actual account agreement and applicable recorded schedule; it does not invent a percentage, version, setup fee or subscription fee. Acceptance uses the current server fingerprint. Company-wide unresolved website categories or rates are linked to their setup/support paths rather than silently accepted.

The right column adapts to the implemented connector:

| Platform | Fields and behaviour |
|---|---|
| Shopify | Private Storefront token, stored-credential state, optional replacement/removal and collapsible setup guidance. No public/Admin token or custom endpoint fields. |
| WooCommerce | Public Store API explanation; no administrator key input. Protected/nonstandard routes require mapped custom integration. |
| BigCommerce | Storefront GraphQL token. No REST management Store Hash input because the current adapter does not use it. |
| Adobe PaaS | The current public GraphQL adapter does not request a credential. Protected Adobe and Adobe SaaS require a separate mapped route. |
| Custom/universal | Same-origin HTTPS search endpoint and dedicated token, with a downloadable JSON contract/reference. Existing compatible v1 mappings retain their version; new goods/service custom mappings use the universal v2 draft contract. |

The save action accepts current terms, prepares configuration only when necessary, stores an entered credential through the encrypted vault and advances to testing. Existing credentials can be retained by leaving the replacement field blank. Raw tokens are not placed in local/session storage, page URLs or downloadable examples, and the input is cleared after submission.

Native API origins currently follow the registered website origin. Cross-origin API setups still require operator support rather than an unchecked arbitrary endpoint override.

### 3. Test and activate

The supplier enters one known product/SKU/service and explicitly authorises a read-only search and private supplier-account image previews. The runner displays diagnostic categories, returned title/price/currency/source, optional video link and missing-capability labels. It does not assume warranty, shipping, exact variant or stock details absent from the response.

Private test thumbnails use a supplier-authenticated proxy tied to the current website-test fingerprint and sample/media index. HTTPS/public-address checks, size/type/dimension limits and concurrency/rate bounds apply. No arbitrary image URL is accepted from the browser. Another supplier cannot access these test previews. This private preview permission does not grant public buyer-display rights or activate the website.

An image URL alone displays “Image proxy pending”; “Image proxy passed” requires a successful browser image load. Video exposure and availability remain separate source observations. Shipping remains unconfirmed in this context because the test has no confirmed destination quote.

Submission is enabled only after a successful test with at least one returned match. It requests the existing **read-only pilot review** and displays pending/approved/active states. A test or submission is not an automatic activation, purchase, reservation or payment. A zero-match successful API response asks for another known item.

## Downloadable contract

`/downloads/agentibe-adapter-contract.json` contains the v2 draft endpoints, illustrative service/product offers, policy examples and a legacy-v1 compatibility reference. It is explicitly a draft integration reference, not a complete generated API or full OpenAPI schema. Tests validate the v2 examples against the actual normalizer.

## Verification

Final full suite: **252 passed, zero failed**. Added checks cover three-step state/guard behaviour, required supplier confirmation, native platform fields, custom-v1 preservation, submission with matched results, pending-review wording, capability honesty, contract examples, unchanged-setting safety and authenticated image-preview isolation.

The isolated HTTP path covers category confirmation → agreement acceptance → saved Shopify draft → credential storage → authorised fixture-backed search → private preview. No real supplier credential, OpenAI request, live Shopify connection, purchase or collection was activated during this work.

Local page, both wizard assets and the JSON download return HTTP 200 with current content. JavaScript syntax checks pass. Browser automation is unavailable in this session, so visual/responsive/focus/thumbnail-load browser checks remain pending; DOM-free state/markup tests do not establish those outcomes.

## Local review

1. Refresh the supplier dashboard with Ctrl+F5.
2. Open Websites & APIs and select the intended website.
3. Confirm Step 1, review terms and provide only the required access in Step 2.
4. Run the known-item test in Step 3. Inspect the actual capability results before requesting review.

No old account, reservation, saved supplier credential or financial record was deleted by this redesign. Prior preproduction gates and live-payment restrictions remain in place.
