# Check the API from your website terminal

This is for the website developer/server administrator. It runs bounded read-only requests, uses the supplied platform/adapter credential only on the approved website origin, and prints a short report without credentials or raw supplier responses. Node.js 22+ is required. It does not deploy code or activate Agentibe.

## Set the test configuration privately

Set server environment variables using your hosting/secret-management tools. Do not paste real tokens into a shared message, screenshot or checked-in script.

Universal custom adapter:
- AGENTIBE_PLATFORM=universal
- AGENTIBE_SEARCH_URL=https://your-domain.com/agentibe/v2/search (use your actual full search URL)
- AGENTIBE_SEARCH_TOKEN: the dedicated adapter token, provided securely
- AGENTIBE_TEST_QUERY: an exact known product/service name
- AGENTIBE_OFFERING_TYPE=product or service
- AGENTIBE_CONNECTION_ID: the connection ID supplied by Agentibe; if omitted, identity matching is not established

Native catalogue connectors:
- AGENTIBE_PLATFORM=shopify, woocommerce, bigcommerce or adobe
- AGENTIBE_WEBSITE_URL=https://your-store-domain.com
- AGENTIBE_TEST_QUERY: an exact published product name
- AGENTIBE_SEARCH_TOKEN: the platform credential, except the supported public WooCommerce/Adobe connector does not require it
- Shopify optionally accepts AGENTIBE_SHOPIFY_API_VERSION (default 2026-10)

If your deployment does not include Node, run this checker from a separate authorised administrator machine or use the guide's curl commands. The website backend can still use PHP, Java, Python or another technology.

## Run from the extracted package folder

```sh
node check-connection.mjs
```

The same command works in PowerShell. Set variables through your environment/secret manager first; no token is passed as a command-line argument. Do not enable shell tracing or verbose credential logging.

## Read the result

- PASS: that particular request/validation succeeded.
- WARNING: optional information, media metadata or identity/lookup coverage remains incomplete.
- FAIL: fix the stated configuration, access, search, schema or no-match issue.
- passed_with_limitations is not full feature readiness; inspect every warning.

The custom check verifies rejected invalid-token access and validates bounded search offers using Agentibe's normalizer. It also tries the same offer lookup, policies and public company-information endpoints. Native checks use their platform connector. Media metadata does not prove browser rendering; no checkout, purchase, reservation or message is performed.

## Finish in Agentibe

A test from the supplier's own server proves only that this machine can reach the API. CDN/firewall/IP rules can still prevent Agentibe from reaching it. Complete Agentibe Step 3 as the second test, inspect real returned data and resolve capability warnings. Neither test automatically grants operator approval or processes buyer payments.

Public HTTPS addresses only: localhost/private-network URLs, embedded credentials, query-string tokens and redirects are rejected. Do not disable these checks to reach internal systems.
