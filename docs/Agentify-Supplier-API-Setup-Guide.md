# Supplier API Setup and Access Guide
Version 1.0 | 9 November 2026 | STG-049

## The agreed supplier experience
Website submission → identify/confirm the product backend → choose “Connect an existing API” or “Create a connector / follow setup guidance” → supplier grants search access → Agentify tests and previews → accepted read-only capabilities become active.

A connection belongs to the supplier's Agentify account. The authenticated service must enforce that ownership. The current implementation prepares account-linked drafts locally; it does not yet provide an authenticated web portal, secure upload form or activation service.

Agentify can generate code, configuration and instructions. It cannot create/deploy an API inside a supplier's website or issue that platform's credentials merely from a URL. Installation or a platform-supported approval process is required.

## What the supplier submits
Business website and product backend; proposed API origin/path if already available; business account/location and categories; intended product visibility; required scopes; credential type/reference; contact for setup; and image/content permission.

Never put tokens into URL query parameters, research documents, JSON setup profiles or chat. A production connection form should send credentials directly to protected server-side storage and retain only a reference in the connection record. That credential-intake service remains to be built.

React, Angular, Vue and Next.js are not sufficient product-backend identification. A Java or Node.js backend may already have a usable search service. Confirm where product data actually comes from before selecting the connector.

## Route A — Existing API
1. Supplier selects “I already have a product-search API”.
2. Supply endpoint/documentation, authentication method, intended read scope and a sample response without secrets.
3. Map query, product/variant identity, price/currency/unit, stock meaning, images and pagination to the Agentify contract.
4. Complete business/domain authority and API permission checks.
5. Store the permitted credential securely where required and run a small read-only search.
6. Preview results, missing/unsupported fields and image rights.
7. Accept capabilities and activate the supplier's connection.

An arbitrary existing API does not automatically match our contract. It needs a platform driver, a mapping adapter or the supplier-side bridge. No order, cart, inventory-write or customer-record scope is needed for the initial search capability.

## Route B — Generate a connector
1. Supplier selects “Help me create a search API”.
2. Agentify selects a supported platform route or generates a starter package for the confirmed backend.
3. Supplier/developer maps their actual search/database to the shared interface, reviews permissions and installs it under their HTTPS site.
4. Provision a dedicated search credential securely; the package contains none.
5. Supplier adds endpoint/credential through the future secure account connection form.
6. Test, preview and activate accepted search only.

The first implemented generator produces a Node.js package. Its search mapping deliberately fails until a developer connects real product search; it does not invent products. Java/PHP/Python and other servers can implement the same HTTPS/JSON contract; code generation for those stacks is not yet delivered.

## Platform-specific guidance

### Shopify
Use the supplier-controlled admin and an authorized Storefront API integration. The Headless channel supports storefront creation, permissions and private tokens. Publish only intended products. Provide the correct shop API hostname and a private server-side Storefront token through secure intake. Test product/variant visibility and price context before activation. Do not substitute an Admin API token or a browser-public token into the private driver field.
Source: [Shopify Headless management](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/manage-headless-channels) and [Storefront API](https://shopify.dev/docs/api/storefront/latest), checked 9 November 2026.

### WooCommerce
For the currently implemented driver, public Store API product search does not need API keys. Supplier participation/authority still needs approval, and source/content rights remain separate.

For a future protected REST integration, WooCommerce documents read-only key creation under WooCommerce → Settings → Advanced → REST API, and an application authorization endpoint. Choose read access, not read/write. Those REST keys are not consumed by the current public Store API adapter; use a separately implemented protected adapter or custom bridge when required.
Sources: [Store API](https://developer.woocommerce.com/docs/apis/store-api/) and [REST authentication](https://developer.woocommerce.com/docs/apis/rest-api/authentication/), checked 9 November 2026.

### Custom backend
Implement POST /agentify/v1/search with a reviewed credential and the shared category/query/quantity/destination-area contract. Return canonical source-backed listings and disclose unsupported filters. The generated Node package includes the handler, source schema foundation, a server bound to loopback, a mapping file and deployment guidance. Put it behind an approved HTTPS gateway; it is not automatically installed or production certified.

For Java or another server, map the same contract to the existing product-search service; the frontend framework stays independent. Cars, property and land require explicit category mapping rather than treating a generic merchandise result as a verified asset record.

## Implemented development interface
From the retrieval project:

    node src/cli.mjs --supplier-setup supplier-setup.example.json
    node src/cli.mjs --generate-connector supplier-setup.example.json

The first command returns a tailored guide and disabled account-linked connection draft. The second generates a package under generated/<supplier-id>, refusing to overwrite an existing package. The example is fictional; no supplier endpoint is contacted.

An example starter package is included for review. It contains no credentials and is not deployed.

## Activation gates and revocation
Business/domain authority; approved endpoint/scopes; secure credential reference if needed; representative search success; field/variant/currency/stock/media review; supplier preview confirmation; and operator capability acceptance.

Search reachability alone cannot activate a connection or verify identity, stock quantity, delivery or legal asset facts. A connection can be paused or revoked; live lifecycle/credential-rotation services remain production work.

## Verification and remaining work
32 automated tests pass, including route selection, disabled drafts, account references, unsafe credentials/URLs, custom endpoint mapping and generation limits. The example package was generated and its server/handler syntax checked. No real supplier API was created, installed, authorized or activated.

Next: implement the authenticated supplier setup screens, account/domain verification, secure credential intake, configuration persistence and acceptance/activation workflow. Automatic product-system detection also remains unimplemented; the current setup function accepts a confirmed/declarative product backend.

Revision 1.0: user-directed API provision/guidance flow and initial backend setup/generator implementation.
