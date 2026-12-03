# Agentibe WordPress/WooCommerce connector 0.2.0

Completed supported implementation: 19 November 2026. Private ZIP distribution; no WordPress.org listing or production merchant certification is claimed.

## Owner experience

**Install → Approve → Pair and test.**

Agentibe: Supplier dashboard → Websites & APIs → selected website → Set up WordPress connector.

WordPress: Plugins → Add New → Upload Plugin → activate → Settings → Agentibe connection. Select approved public data and save. In Agentibe, review website-specific API purpose and commission terms, create a temporary installation code, then paste the Agentibe HTTPS address and code in WordPress. Run a known-item test in Agentibe. No source files, environment variables, API schemas or terminal commands are required for this supported path.

## Implemented

- Installable maintained plugin, real WooCommerce public Store API search and lookup, selected published-service-page discovery, public company information and policy answers.
- Server-side-generated random read credential, hash-only storage in WordPress, existing AES-GCM vault storage in Agentibe, expiring single-use hashed enrolment codes and exact website/endpoint/connection identity binding.
- Explicit versioned read-only permission separate from commission agreement. Other websites and existing Node/platform connections remain isolated. An approved replacement of a Woo public catalogue connection is supported; this does not silently replace other platform methods.
- Permanent read credentials and scoped revocation credentials are absent from normal settings HTML. A separate revocation-only credential permits disconnect without retaining the plaintext read key.
- Disconnect/deactivation commits local access denial before a network call. Remote revocation is attempted, and pending context is retained if the service is unavailable. A concurrently completed pairing is not overwritten. Uninstall deletes connector settings, never business pages or Agentibe financial history.
- Product prices use exact minor-unit-to-decimal conversion. Public SKU/attribute evidence is preserved. Variable parents do not claim exact variant price/stock, and unsupported variant lookups fail explicitly.
- Opt-in Woo product images, selected-service featured images and public core video attachments. Sources are HTTPS supplier URLs; no generated product photos or fabricated media links.
- Buyer-confirmed supplier product-page and quotation-page handoffs. These do not grant payment processing or verified order tracking.
- Bounded search (maximum 10 results), selected services (maximum 20), native video queries (maximum 2 attachments per offering), request-size/rate guards, explicit unsupported constraints and UTF-8-safe text truncation.
- Private Update URI integration, versioned same-origin metadata/package endpoints and SHA256-verified package downloads with redirects disabled. Only the current Agentibe plugin update is handled, including bulk-update cases; other plugins are left alone. No automatic unreviewed update is enabled.
- Ready method records, downloadable aliases and installation references updated from the superseded manual-key copying flow. General obsolete forms remain retired.

## Validation

337 whole-application tests passed; zero failures or skips. The WordPress PHP harness passed 64 behavior assertions, including wrong identity/key, private content exclusion, permission/nonce checks, pairing, rejected binding cleanup, media bounds, malformed queries, unconfirmed filters, update integrity, unrelated plugin updates and offline revocation retry. Native PHP files passed syntax checks.

Actual WordPress Playground runtime: WordPress 7.1.5, WooCommerce 11.3.0, PHP 8.3.36 (WASM/SQLite). Installed the actual plugin and WooCommerce, created controlled product/service/page/attachment records and tested anonymous REST calls with the connector credential. Product price 1250.50, RAM 32GB, SKU, public video URL, selected-service image, quotation-based services and company facts were retrieved. Wrong keys returned 401; private-page text was excluded. Returned records passed Agentibe's real offer and supplier-information normalizers. Media URL retrieval was tested; browser image rendering/video playback was not claimed by this test.

Actual WordPress core bulk Plugin_Upgrader used a checksum-verified synthetic test update (0.2.0 to test-only 0.2.1). It preserved active status, enabled connection, credential hash and website identity. Native uninstall then removed connector settings while retaining a business page. Version 0.2.1 is a private test fixture, not a published release. The native single-update method silently deactivates and relies on its caller/UI for reactivation; the tested active-state preservation path was the standard bulk updater.

The runtime test exposed object-valued Woo internal REST data not represented by the original array-only fixture. The plugin now normalizes that wire data and the regression fixture includes object-valued prices/attributes. The interrupted initial Woo download was retried using a complete official versioned archive; it did not indicate a connector failure.

## Supported boundaries

Standard simple Woo products and variable-parent discovery; selected published, non-password WordPress pages for services/policies. Custom product types, exact variation selection, native booking slots, membership-protected/dynamic page-builder data and arbitrary custom fields need separate source integrations. The settings picker currently lists up to 100 public pages; it does not crawl all site content. Multisite is not certified. Declared minimums (WP 6.2/PHP 8.1) are package requirements, not evidence that every older combination was tested.

Real external merchant hosting/MySQL, browser visual QA, media delivery/playback, high-load behavior and novice timing studies remain pilot validation. No real supplier credentials, account records or buyer funds were modified in this stage. Verified order/payment callbacks and commission collection remain separate; live billing stays disabled.

Remote WordPress requires a publicly reachable trusted Agentibe HTTPS address. A controlled HTTPS tunnel can be used during local development. The loopback exception is disabled by default and requires explicit local-test constants. The reserved .invalid Update URI identifies the private update hook; all network update traffic goes to the approved paired Agentibe origin. Updates require that service to be reachable and the plugin active/configured, or an authorised manual ZIP install.

## Artifacts and next stage

Source: supplier-connectors/wordpress/agentibe-wordpress-connector/. Package: public/downloads/agentibe-wordpress-connector-0.2.0.zip (the unversioned download points to the same bytes). Release metadata: public/wordpress-connector-release.json. Owner UI: public/wordpress-connect.*. Pairing services and HTTP tests: backend/src/wordpress-connection-* and backend/test/wordpress-connection-http.test.mjs.

Next connector family: PHP/Laravel. Continue the same install/approve/test pattern and source-specific compatibility gates. Do not infer generic database access from a framework name.

## Primary references

Accessed 19 November 2026; Agentibe architecture is our implementation, not a vendor guarantee.

- WordPress installation: https://wordpress.org/documentation/article/manage-plugins/
- Nonces and capabilities: https://developer.wordpress.org/apis/security/nonces/
- Read-only REST permission callbacks: https://developer.wordpress.org/reference/functions/register_rest_route/
- Update URI hostname hook: https://developer.wordpress.org/reference/hooks/update_plugins_hostname/
- Package verification hook: https://developer.wordpress.org/reference/hooks/upgrader_pre_download/
- Core bulk updater: https://developer.wordpress.org/reference/classes/plugin_upgrader/bulk_upgrade/
- Silent single-update deactivation: https://developer.wordpress.org/reference/classes/plugin_upgrader/deactivate_plugin_before_upgrade/
- Woo Store API: https://developer.woocommerce.com/docs/apis/store-api/
- Official Playground test tooling: https://developer.wordpress.org/playground/handbook/guides/programmatic-playground-cli/
