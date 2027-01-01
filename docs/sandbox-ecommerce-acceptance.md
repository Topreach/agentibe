# Ecommerce seller → buyer photo acceptance

Run from the workspace root:

```sh
npm --prefix mobile run test:sandbox:ecommerce
```

The test starts a fictional WooCommerce Store API-shaped shop, connects it through
the real WooCommerce adapter, runs the supplier dashboard health check, approves
an isolated read-only pilot, and searches it using the real buyer page and search
endpoint. The real session-bound image endpoint fetches and validates JPEG data
from the shop. No browser search or image response is mocked.

The test-only transport maps one fictional HTTPS supplier identity to its local
HTTP fixture. Production public-address, DNS and image validation policies are
unchanged. Supplier accounts, buyer guest history, approval registry and offer
handles use in-memory stores. Default preview telemetry may record bounded local
AI-outage counters in ignored `work`; no production account or provider is used.

Two synthetic smartphone offers cost BHD 25 and BHD 29. Generic existing catalogue
photos illustrate media transport, not the exact physical model or real stock.
The fixture has no checkout, live booking or payment functionality. It must not
be published into the production supplier registry.

The external model is deliberately unavailable. The browser enters the genuine
manual-review fallback, confirms the request, receives both products and opens
both gallery images. Another browser context must receive HTTP 404 when reusing
the buyer's private photo URL. This does not certify real-model interpretation,
supplier email verification, real WordPress installation, PostgreSQL deployment,
buyer/supplier enquiry replies or real internet connectivity.

Desktop 1440×900 and phone 390×844 passed on local Chromium on 1 January 2027
(Bahrain time). JSON report and gallery screenshots are under
`work/sandbox-ecommerce/`. Initial test iterations found a production fallback
bug: the required hidden description was empty after an AI outage. The chat now
copies the preserved sourcing messages into that field before opening review.
The fixture also explicitly declares the `phones` supplier routing group.

For a manual preview:

```sh
npm run sandbox:ecommerce
```

The command prints local buyer and shop URLs. Open the buyer URL, send a request,
then complete manual review (goods, retail, buy, local, Bahrain, Manama, quantity 1,
supplier search terms `smartphone`) and confirm. This is a local developer fixture,
not a production ecommerce website.
