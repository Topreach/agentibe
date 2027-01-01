# Seller-to-buyer retrieval acceptance

Run from VS Code's terminal in the repository root:

```powershell
npm run test:sandbox:connections
```

The command runs the ten-path integration/negative suite, existing connector and
evidence regressions, then the desktop/phone buyer browser suite. Outputs go to
ignored `work/sandbox-connections/`: `summary.json`, logs, `report.json`, per-method
field-coverage attachments, failure traces and gallery screenshots. A skipped PHP
runtime test makes the summary incomplete rather than passed. Install PHP or set
`AGENTIBE_PHP_BINARY` if needed. Existing portable Windows PHP is detected.

## What was tested

| Connection path | Local seller environment | Real hosted installation |
| --- | --- | --- |
| WooCommerce Store API | HTTP catalogue simulation → real adapter → buyer | Pending |
| Shopify Storefront API | GraphQL HTTP simulation → real adapter → buyer | Development store needed |
| BigCommerce Storefront API | GraphQL HTTP simulation → real adapter → buyer | Sandbox store needed |
| Adobe Commerce | GraphQL HTTP simulation → real adapter → buyer | Test installation needed |
| Custom legacy API | HTTP listing contract → real adapter → buyer | Pending |
| Universal API | HTTP universal offers → real adapter → buyer | Pending |
| Node connector | Actual connector HTTP handler and middleware → buyer | Actual install/lifecycle fixture also tested; real host pending |
| WooCommerce push feed | Signed real ingestion → stored snapshot → buyer | Platform webhook delivery pending |
| Shopify push feed | Signed real ingestion → stored snapshot → buyer | Platform webhook delivery pending |
| Universal push feed | Signed real ingestion → stored snapshot → buyer | Real sender pending |
| WordPress connector | Real PHP plugin harness and pairing/revocation tests | Real WordPress/WooCommerce installation pending |

The universal Node source here is controlled fictional data, not automatic
database discovery. Next.js routing and Express/Node installer behavior are
covered by existing connector regressions, not a hosted framework deployment.
Other website frameworks are not certified by these tests.

## Buyer information and evidence expectations

| Information | Expected behavior / scope |
| --- | --- |
| Name, description, product identity / SKU | Preserve source data and normalize markup; no invented products |
| Price, currency, quantity and price basis | BHD 25 and 29 fixtures remain distinct; no currency conversion or hourly/project mixing |
| Shipping, tax, duties, fees, final total | Missing amounts stay null/unconfirmed, not zero; no final confirmed total |
| Photos, captions and gallery | Both approved source images load on desktop/phone; missing images fail safely |
| Supplier name, country, area | Bound supplier identity is retained; local scope excludes an unserved city |
| Source URL, retrieval time, snapshot age | Preserve provenance; expired feed returns no offers |
| Availability / stock | Only source observations; snapshots require confirmation and do not reserve stock |
| Brand, model, RAM, storage, condition | Structured API fixtures preserve these supplier claims; native unmapped fields remain absent |
| Quality, warranty, minimum quantity | Rich API fixtures preserve supplier statements, never independent verification |
| Delivery lead time / service area, returns | Preserve explicit rich API statement; no fabricated shipping quote or policy |
| Certifications, exact available quantity | Deliberately missing fixture evidence must remain absent |
| Supplier capabilities / capacity | Existing matching tests check explicit profiles, missing evidence and stated conflicts |
| Reviews and ratings | No test purchases exist, therefore zero reviews and no fabricated average |
| Company contacts, opening hours, buying terms | Existing supplier-knowledge and PHP tests validate source ownership, freshness and unknowns |
| Services | Existing service tests cover fixed/hourly/starting/quote semantics, service modes, scope and technology evidence |
| Privacy and access | Buyer session handles do not work for another buyer; paused suppliers cannot supply new searches or details |
| Supplier failure, revoked access, bad feed signature | No invented fallback offers; invalid feeds fail; paused registry is excluded |
| Checkout, booking and payment | Read-only pilots refuse handoff; no orders/payments are generated |

Native WooCommerce/Shopify/BigCommerce/Adobe and platform feeds currently map only
their supported fields. They do not gain structured quality, warranty or return
mapping just because the sandbox includes text about those subjects. Rich
custom/universal/Node paths explicitly test those specifications. Adding native
metafield/attribute mappings is separate product work and should use documented
platform fields and source evidence. These gaps are not marked verified.

## Limits and next acceptance

All fixtures are fictional, isolated, in memory, read-only and local. HTTP
transport maps only the declared fictional HTTPS host to a loopback server;
production SSRF/DNS checks are unchanged. Photos are generic existing catalogue
photos used to prove transport, not photographs of an actual offered phone.
No account credentials or provider keys are required. No protected environments
are read to configure these fixtures.

The AI model is deliberately unavailable and the real manual-review fallback is
used. No browser search or image response is intercepted. Signed feeds enter the
actual ingestion service directly; real webhook ingress/network delivery still
needs a hosted test. These tests do not cover real email verification, live AI,
PostgreSQL production configuration, enquiry/reply exchanges, property/vehicle
catalogue integrations, or real payment settlement. Those remain separate gates.

For manual previews: `npm run sandbox:connections`. It prints a local buyer URL
for each method (ports 43100–43109). Finish manual review with goods / retail /
buy / local / Bahrain / Manama / quantity 1 / supplier search term `smartphone`.
Never add these fictional suppliers to the production registry.
