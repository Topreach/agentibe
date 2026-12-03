# Connect an existing supplier API

Updated 2026-11-19.

Supplier flow: Add website → Connect securely → Test and activate.

Suppliers who already have an API can choose “I already have a product/service API”. No plugin installation or code download is required for a compatible API.

For Shopify, WooCommerce, BigCommerce and supported Adobe Commerce PaaS, select the native platform. Agentibe uses its matching connector and requests only the relevant access details. Existing native configurations remain native when guidance is changed.

For custom APIs, enter the full HTTPS search endpoint and a dedicated read-only Bearer token. The existing custom API must implement Agentibe universal v2. Different JSON formats, authentication methods or separate API origins require mapping or operator approval; an arbitrary API URL is not automatically compatible.

Accept the website-specific read-only authorisation separately from commission terms. Save the configuration and credential securely, then run a known-product or service search. Inspect the returned sample before requesting activation.

The saved test distinguishes catalogue-compatible results from reachable responses with no matches. Search compatibility does not confirm offer lookup, policies, company information or checkout attribution. Operator approval remains separate.

Validation: 324 automated tests passed, zero skipped. Includes direct existing-API fields without installer steps, method-specific guide presentation and compatibility metadata. No new external supplier API or browser visual test was performed for this change.
