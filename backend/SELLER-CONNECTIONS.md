# Seller API Driver Connections
Version 0.3.0 | 9 November 2026

## How the connection works
Reviewed buyer request → Agentify router → seller-specific driver → authorized product search → normalized offers → comparison.

React, Angular, Vue and Next.js storefronts can use the same commerce backend; Java, Node.js, PHP and other servers can expose the same HTTPS/JSON contract. Select the driver by product system and permissions, not by visible website design.

## Implemented routes
| Route | What works in code | Limits |
|---|---|---|
| WooCommerce Store API | Encoded product search, minor-unit prices, stock claims, image metadata and source links | First page; variable parent prices stay unknown; no wholesale/delivery guarantee |
| Shopify Storefront | Versioned GraphQL search, separate variant offers, private server token reference and source links | Store-specific authorization; bounded products/variants; sale availability is not stock quantity |
| Agentify standard search | Category-aware JSON request and canonical response for custom/existing APIs | Supplier implements this contract or an adapter; not a native feature of every website |
| Node.js seller bridge | Authenticated handler delegates to the seller's actual read-only product search function | Library only; mount behind seller HTTPS, supply dedicated credentials and production controls |

No Java/Angular/Vue installation package is claimed. Java and other backends can implement the standard contract; the visible frontend does not need rebuilding. No supplier API is automatically created by adding a browser script.

## Configure and run
The three records in connections.example.json are disabled and contain no credentials. Locations are examples, not market restrictions. Operator-owned configuration must record actual supplier identity, business location, permitted categories, endpoint, authorization evidence and media rights.

Commands, from the project directory:

    node src/cli.mjs --supplier-check connections.example.json
    node src/cli.mjs --supplier-search connections.example.json search.example.json

Unchanged examples produce no connected sources and do not contact example domains. Registry files are trusted server configuration, not arbitrary buyer input or a completed supplier-signup service.

Private supplier tokens are environment-variable references, separate from the OpenAI key. Shopify uses a private Storefront token. No supplier secrets were provisioned or printed.

## Standard custom-search contract
Endpoint: POST /agentify/v1/search with agreed authentication.
Request fields: contractVersion “1.0”; category; buy/rent/lease transaction; query; quantity; purchase mode; destination country/area; hardConstraints; page with limit 10 and null cursor.

Return: contractVersion, listings, page.hasMore and unsupportedFilters. Canonical listings need id/category/transaction/title, price amount/currency/basis, source URL/retrieval time, category attributes and optional rights-tagged media. See test/fixtures.json for fictional examples and src/engine.mjs for baseline validation.

The driver stamps the approved supplier identity and namespaces listing IDs. A supplier's item/dispatch location never replaces its business country. Exact local area labels are temporary, not Maps radius matching. Unsupported hard filters, delivery, quantity reservation and wholesale context remain visible. Product/variant continuation is reported but not automatically fetched in this version.

The custom driver shares only destination country/area, not street addresses or email. The Node seller bridge uses the same restricted read context and does not accept write operations.

## Connection controls
Public HTTPS hostname/origin validation, DNS-pinned public addresses, blocked private/special ranges, no redirects or embedded credentials, bounded requests/responses, deadline/abort handling and safe errors are implemented. Errors distinguish unauthorized, rate-limited, timeout, malformed and unavailable states. Media rights default false.

health() reports search_reachable and lists unverified identity/location/fulfillment aspects. Reachability does not activate or certify a seller. Configuration authorization is an operator record; business ownership verification remains future onboarding work.

## Verification and next work
32 automated tests passed: 10 foundation tests and 14 connector/transport/bridge checks plus 8 setup/generator checks using mocked HTTP and DNS. No real seller endpoint was queried or activated.

Before production: real permitted supplier trials, full request/response schemas, installation/OAuth flows where needed, persistent registry and audit, per-user rate budgets, full pagination, category-specific filters, stock quantity and delivery quotes, actual media policies and authenticated UI/backend connection. No cart, message, order or payment writes are enabled.

Official sources checked 9 November 2026:
- [WooCommerce Products API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/products/).
- [Shopify Storefront API](https://shopify.dev/docs/api/storefront/latest).
- [Shopify search](https://shopify.dev/docs/api/storefront/latest/queries/search).
- [Shopify variants](https://shopify.dev/docs/api/storefront/latest/objects/ProductVariant).

The standard JSON contract and Node bridge are Agentify interfaces, not an industry-wide access permission.

## Guided setup and connector generation
Version 0.3.0 adds supplier account-linked disabled drafts, system-specific guidance, existing endpoint metadata and a Node package generator. See src/connections/setup.mjs and supplier-setup.example.json. A generated package does not create a remote API, credential or active supplier.

## Account activation gate — v0.4.0

Every enabled connection needs ownerAccountId and an active supplier account with the matching connection accepted. CLI usage: node src/cli.mjs --supplier-check connections.json --accounts account-store.json (or --supplier-search connections.json request.json --accounts account-store.json). Without a trusted account store enabled searches fail closed. See ../Agentify-Supplier-Accounts-and-Oversight.md for the account workflow and production boundaries.
