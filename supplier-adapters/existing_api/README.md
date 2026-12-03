# Use an existing supplier API

No plugin or developer starter needs to be installed when the API is already compatible.

1. For Shopify, WooCommerce, BigCommerce or Adobe Commerce PaaS, select that platform and use its supported native access fields. Agentibe configures its standard catalogue endpoint.
2. For a custom API, select I already have a product/service API. Enter its full same-website HTTPS search endpoint and dedicated read-only Bearer token. Review the stated API-use permission and commission agreement.
3. Save and run a known-product/service compatibility test. Inspect returned names, prices, variants, media and missing details. This checks actual retrieval, not merely whether the URL responds.

The custom existing-API path uses the included Agentibe universal v2 contract. An arbitrary REST/GraphQL response, another authentication method or a separately hosted origin is not automatically compatible. Prefer the correct native connector; otherwise map the format or request operator approval as appropriate. Never substitute an administrator password or unrelated platform/OpenAI token.

Only catalogue search is checked by the current connection test. Offer lookup, company policies/contacts and verified order attribution are separate capabilities. An empty result does not complete setup. No API deployment, plugin installation, purchase or activation is performed by selecting this path.
