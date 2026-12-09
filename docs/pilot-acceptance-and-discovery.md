# Supplier transaction acceptance and public discovery

Updated 9 December 2026. Buyer payments take place on the supplier website. Agentibe must independently verify attributed orders before recording supplier commission. No real supplier, email, payment-provider or OpenAI calls are made by the automated transaction tests.

## Software preparation

- `npm run seo:audit` performs eight bounded public GET requests: robots.txt, sitemap and six public pages. It checks Googlebot rules, sitemap membership, titles/descriptions, canonicals, indexing directives, initial HTML headings and explicit insecure asset references. It follows no redirects, submits no forms and uses no private configuration. It does not prove Google indexing or Search Console ownership. An audit failure exits 2; an invalid command exits 1.
- `/buy` and `/supply` now include the same role heading and introductory copy in initial HTML as the client application. The client replaces that entry content when it mounts. Account, dashboard and other private pages retain noindex and do not receive public entry content. Browser verification checks that only one heading remains after mounting.
- `npm run shared:pilot:status -- --hostname agentibe-sandbox.myshopify.com` inspects the configured PostgreSQL database in an enforced read-only repeatable-read transaction. It reports existing website ownership, publication, matching test records, order-source setup and counts of website orders and commission ledger entries. It decrypts no credentials, contacts no suppliers, queues no jobs and makes no account changes. Historical records are not presented as a new live compatibility test.
- PostgreSQL acceptance tests exercise buyer search and price recheck, supplier-only referral handoff, independently verified signed paid-order reports, partial and final refunds, wrong-amount rejection and duplicate paid/refund replay. The authoritative order API is simulated. Passing these tests does not establish a real Shopify order or payment-provider integration.

## Current hard gates

1. The production merchant verifier rejects Shopify test transactions. Never disable that protection on agentibe.com to make a sandbox test appear successful. Use an isolated staging application and database for sandbox financial records. The runtime does not yet expose a turnkey staging sandbox activation switch.
2. Shopify Storefront catalogue credentials do not grant Admin order access. The order API requires a separately authorised read-only order scope and credential. Keep it in protected configuration, not a chat message or shell history. See Shopify's [Order API](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order).
3. Native Shopify/WooCommerce order normalizers currently confirm paid orders. Native refund/fulfilment proof requires the approved universal confirmation endpoint; adding a signed report does not remove that requirement. Do not advertise native refund acceptance as complete. Shopify documents that a Refund object alone is insufficient proof: associated transaction status matters. See [Refund API](https://shopify.dev/docs/api/admin-graphql/latest/objects/Refund).
4. Referrals require the current commission terms, authority, approved order source and appropriate billing mandate. A passing catalogue test alone must not bypass these gates.
5. Live collection and outbound communications remain disabled until their explicit configuration and acceptance tests are completed. A simulated ledger test does not authorise a charge.

## Account-owner work

- In Google Search Console, add the agentibe.com Domain property, publish its provided TXT record in Cloudflare, verify ownership and submit `https://agentibe.com/sitemap.xml`. Review URL Inspection for /, /buy, /supply and /supplier/api-guide. Do not delete the verification record after approval. [Google ownership instructions](https://support.google.com/webmasters/answer/9008080).
- Keep the existing Shopify development store and sample products published to the intended Headless channel. Prepare one exact product title, its variant and price, and optionally a product with video. No real payment is needed for catalogue testing.
- Complete private authorisation of the order source only when isolated sandbox testing is ready. Do not paste credentials into chat. Do not place a Shopify test order through the production Agentibe ledger.

## Server diagnostic after deploying this revision

Use the active release directory rather than the old SQLite checkout:

```bash
cd "$(sudo systemctl show agentibe-shared-web --property=WorkingDirectory --value)"
sudo /usr/bin/node --env-file=/etc/agentibe/shared.env \
  scripts/shared-pilot-status.mjs --hostname agentibe-sandbox.myshopify.com
node scripts/audit-public-discovery.mjs --origin https://agentibe.com
```

These commands are read-only. Share the resulting diagnostic summary, not the environment file. Do not rerun migration/import or restore SQLite for this release; schema remains 3. A newly pushed revision is not live until both shared services use the updated release.

## Acceptance evidence to record

Record release revision, test date, supplier hostname, exact product/variant, currency, quoted price, known-item result, image/video behavior and observed latency. For isolated order tests record sanitized order/event references, eligible subtotal, rate snapshot, expected commission, partial/full reversal totals and replay results. Exclude passwords, API credentials, referral tokens and buyer personal data from shareable reports. Keep real-provider evidence separate from simulated results.

## Verification for this revision

638 application tests passed; four unrelated PHP-runtime tests were skipped locally. Twelve isolated PostgreSQL tests passed across commerce, signed merchant reports and read-only pilot inspection. Browser checks verified one Buyer/Seller heading after client mounting and 46 local public-discovery checks. The live pre-deployment audit returned HTTP 200 for all eight public documents and identified the two initial-heading gaps fixed in this revision. Google indexing, live supplier acceptance and external payments were not certified.

