# Agentibe: no-code supplier connection research and development

Research date: 19 November 2026 · Documentation and local development · No public deployment

## Decision

Use a connection-method resolver with a strict preference order: supported public catalogue API → approved platform-app authorisation → installable platform plugin → compatible existing API/feed → developer-assisted custom mapping. The supplier sees only the method their website needs. A frontend technology signature is a hint, not authority to access a server or database.

Do not describe a starter template as a no-code connector. Merchant no-code means the administrator can complete installation/authorisation and obtain a real searchable result without editing source files, running a terminal command, designing response JSON or requesting an unrestricted administrator credential. Some hosts restrict plugin installation; this is an actual eligibility condition, not something detection can overcome.

## Official-source findings and preferred methods

| Platform/situation | Best supplier experience | Confirmed platform mechanism | Agentibe readiness and requirements |
|---|---|---|---|
| Shopify | Connect → Shopify approval → automatic token handling → real product test | Standalone app OAuth authorisation-code grant; embedded apps have a different token-exchange path [E-NC01] | Existing private Storefront-token connector is live-tested against the owner's sandbox. A merchant-installable app is not yet registered/configured here. OAuth tokens are not interchangeable with the current private Storefront token; adapter and credential handling must be implemented accordingly. |
| WooCommerce public catalogue | Confirm store → authorise use → known-product test, with no administrator key | Public Store API products expose public catalogue data [E-NC02] | Existing native public connector. Prefer this when catalogue access alone fulfils the requirement. Protected/custom stores can need another method. |
| WordPress services / WooCommerce plus business answers | Upload plugin ZIP → approve selected public information → copy its generated private code → test | WordPress supports plugin upload/activation; custom REST routes require permission callbacks [E-NC03, E-NC04] | New installable pilot developed this stage. Real mapping is implemented for public Woo Store API products, selected service pages and approved company/policy facts. Real-site staging install is still pending. |
| WooCommerce authenticated extensions | Platform authorisation rather than manually copying a full administrator credential | /wc-auth/v1/authorize can create application keys with permissions [E-NC05] | A later choice if authenticated Woo data is genuinely needed. It is not necessary for the current public catalogue route. Do not request order/customer access merely to search products. |
| BigCommerce | Install app → merchant approves scopes → connect and test | Registered single-click apps use OAuth and required callbacks; marketplace callbacks require HTTPS [E-NC06] | Native Storefront connector exists, but single-click app registration/credential lifecycle and a real store test remain outstanding. |
| Wix | Install a Wix app → approve permissions → test supported catalogue/business capability | Self-managed apps support OAuth using app and installation identities [E-NC07] | Research-confirmed mechanism; Agentibe Wix adapter/app is not implemented or live-tested. Treat as planned. |
| Squarespace | Install an OAuth extension, with authorised scopes | Commerce APIs support keys and OAuth; extensions require OAuth [E-NC08] | Research-confirmed mechanism; Agentibe adapter/extension is not implemented. Plan eligibility, supported APIs and publication need validation. |
| Adobe Commerce/Magento | Supported native catalogue access; otherwise an installable integration reviewed for that deployment | Existing supported Agentibe PaaS catalogue adapter | Do not treat Adobe SaaS, PaaS and every Magento extension as identical. App-specific installation and real merchant compatibility remain unverified. |
| Custom Node/Next/PHP/Python/Java/.NET application | Reuse a compatible authorised API/feed or an application-specific deployable package | Any compatible server can implement an authenticated JSON contract; public HTML does not disclose its schema or grant install rights | Current language scaffolds remain developer-assisted. A universally automatic no-code mapping from arbitrary private data models is not demonstrated. Framework detection alone cannot fill this gap. |

## What the first new installer actually does

The WordPress pilot is an installable ZIP, not a PHP file that the owner must edit. An administrator installs it through Plugins → Add New Plugin → Upload Plugin and opens Settings → Agentibe connection.

The owner selects public service/policy pages, enters contact details intended for buyers, optionally permits public shop-address/image sharing and explicitly authorises read-only access. The plugin generates a random private connection code, shows it once and stores only its hash. The administrator can rotate or revoke it. Agentibe has a plugin-specific setup screen that fills the normal REST endpoint and asks for the code; the exact endpoint shown by WordPress can be copied if hosting/routing differs.

Products are queried on demand through WooCommerce's existing public Store API with a maximum of ten results, not copied from the entire catalogue. Non-published/password-protected products are excluded defensively. Variable parents require variant/price confirmation. Services are read only from selected published pages and remain quotation-based with unknown timing/mode until explicitly provided. Terms, delivery, returns, warranty and FAQs come from selected published pages; private pages are excluded. No AI needs to invent mappings for these supported standard sources.

The plugin provides search, exact public offer lookup, policies and public knowledge routes under the WordPress REST prefix. Every route requires the dedicated token and a valid Agentibe connection identifier. The universal driver supplies X-Agentibe-Connection-Id only on its own authenticated requests; native Shopify tokens are not reused as custom adapter credentials.

## Scope, safety and remaining capability gaps

- Catalogue and knowledge access is read-only. There are no order/customer-account/card endpoints or purchase/write operations.
- Administrator changes require the manage_options capability plus a WordPress nonce. Deactivation disables access and removes the stored hash.
- HTTPS and non-Plain permalinks are required. A host that blocks Authorization headers or REST calls must be addressed during the real staging test.
- The default authenticated allowance is 120 requests per idle-expiry rate window; scale/concurrency behavior requires real-load evaluation. Search and text budgets remain bounded.
- The current owner page lists up to 100 published pages and allows up to 20 service pages. A larger-site picker/pagination remains future work.
- Product images are available only when explicitly authorised. Video mapping, structured service prices/schedules, all Woo extension-specific data, automatic destination delivery quotes and exact variable-variant search are not claimed.
- Commission/order attribution is a separate integration. This read-only installer does not establish verified paid-order attribution or commission collection.
- Search-group routing remains the indexed Agentibe registry. The plugin does not broadcast or crawl millions of suppliers.
- A native API or installable plugin cannot truthfully answer absent/unknown policy information; the Buyer Bot must keep that uncertainty visible.

## Verification performed

An official portable PHP 8.4 runtime was downloaded from php.net and its published SHA-256 checked before use. It remains in the local work directory and is not bundled in the application/plugin.

The actual plugin passed PHP syntax validation and a PHP harness with WordPress/WooCommerce function doubles. The harness checked 32 assertions covering route authentication, invalid credentials, connection identity, bounded/public-only catalogue search, exact minor-unit decimal conversion, variable-price uncertainty, selected service pages, private-page exclusion, administrator/nonce checks, hashed-only code storage, consent identity and revocation. Agentibe tests then normalized the returned products, services and knowledge using the actual application normalizers.

The full application suite passed 322 tests with zero skips. The new WordPress guide/setup path has regression coverage; existing supplier isolation, buyer focus, routing and commission tests continue to pass.

This is not equivalent to installing the ZIP on a real WordPress/WooCommerce host. Full staging install, native plugin conflicts, multisite behavior, non-English content, PHP/WP/Woo version matrix, reverse proxy/CDN behavior, higher concurrency and novice usability remain unverified. The installer is therefore explicitly labelled staging pilot. No existing supplier token or activation state was modified.

## Acceptance gates for a genuinely easy connection

Measure the supplier journey rather than promise an untested “60 seconds”:

1. An owner unfamiliar with Agentibe completes the supported path without editing code or using a terminal. Record completion rate, median/p95 duration, failed steps and required support.
2. The owner understands and accepts the exact read-only purpose and chooses the information to share. No administrator password or unrelated broad permissions are requested.
3. Agentibe detects or permits correction of the method, configures supported endpoints and validates a real product/service plus capability coverage.
4. Uninstall/revoke and server upgrades produce clear connection status changes without changing another website's configuration.
5. Missing policies/media/service price/variant details are labelled independently. A partial connection is not advertised as a full-function integration.
6. Supplier-side and Agentibe-side tests both succeed; no-code suppliers are not required to run the developer-only terminal checker.

## Execution order

**Now:** retain the public Woo connector and existing Shopify private-token pilot; provide the WordPress installable staging pilot for standard WordPress services/Woo business-information needs.

**Next:** run the WordPress installer on an owned staging store with a novice owner. Fix any install, settings, data and token-copy friction before a release claim. Assess whether a short-lived pairing-code exchange is worthwhile: it can eliminate secret copying but needs a public Agentibe HTTPS service and a complete authenticated single-use pairing protocol.

**Then:** register/configure the Shopify app in the owner's developer account, choose the appropriate distribution mechanism [E-NC09], implement the correct OAuth/adapter credential lifecycle and test installation/uninstall/reinstall. A development tunnel can support callbacks while Agentibe remains local; it does not by itself make the app production-ready.

**Expand:** BigCommerce single-click, then selected Wix/Squarespace/other platforms based on real supplier demand. Only label a method no-code after its owner-operated acceptance test. Keep proprietary/custom applications explicitly developer-assisted until a specific data source is supported.

## Evidence/source register

All sources accessed 19 November 2026. Conclusions about Agentibe's preferred order are engineering judgments based on these mechanisms, not vendor guarantees about Agentibe.

- **E-NC01:** Shopify, standalone app authentication and access-token options. https://shopify.dev/docs/apps/build/authentication-authorization/authenticate-standalone-apps and https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens
- **E-NC02:** WooCommerce, public Store API and product endpoints. https://developer.woocommerce.com/docs/apis/store-api/ and https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products
- **E-NC03:** WordPress, plugin ZIP upload and activation. https://wordpress.org/documentation/article/manage-plugins/
- **E-NC04:** WordPress, REST route permission callback. https://developer.wordpress.org/reference/functions/register_rest_route/
- **E-NC05:** WooCommerce, application authorisation endpoint and permissions. https://woocommerce.github.io/woocommerce-rest-api-docs/ and https://developer.woocommerce.com/docs/apis/rest-api/authentication/
- **E-NC06:** BigCommerce, single-click OAuth/callback and approval requirements. https://docs.bigcommerce.com/developer/docs/integrations/apps/tutorial-single-click-app/3-single-click-auth and https://docs.bigcommerce.com/developer/docs/integrations/apps/guide/approval-requirements
- **E-NC07:** Wix, application authentication. https://dev.wix.com/docs/build-apps/develop-your-app/auth/about-authentication
- **E-NC08:** Squarespace, API-key/OAuth permissions and extension requirements. https://commerce-apis.squarespace.com/commerce-apis/authentication-and-permissions
- **E-NC09:** Shopify, distribution-method selection. https://shopify.dev/docs/apps/launch/distribution/select-distribution-method
- **E-NC10:** PHP, official release download manifest used for checksum verification. https://www.php.net/~windows/releases/releases.json

## Decisions and open questions

**D-NC01:** Prefer platform authorisation/installation to requiring merchants to generate API code. Supersedes presenting all framework templates as the main easy connection path.

**D-NC02:** Public Woo catalogue remains the lowest-friction supported product-only route. Do not require the new plugin for that use case.

**D-NC03:** The new WordPress installer is a staging pilot with actual standard data mapping. Do not claim production validation or arbitrary custom-field/extension support.

**D-NC04:** Keep Shopify's working private-token pilot while building an app-based authorisation route separately; do not confuse Admin OAuth tokens and private Storefront tokens.

Open: first WordPress staging environment and permission to install; supported WP/Woo/PHP version matrix after real testing; registered Shopify app/distribution choice and public callback configuration; multi-currency/variant/service coverage; product grouping freshness; pairing design; translation/usability tests; larger page picker; marketplace/security review and maintenance process.
