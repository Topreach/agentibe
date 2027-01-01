# Bulk quotation and introduction tracking

Bulk/wholesale searches now return a quotation-required procurement flag and the
reviewed quantity. The offer popup exposes **Request bulk quotation** as an
action. The form captures specifications/quality requirements, delivery/service
location, optional required-by date and a message. Quantity must match the
server-held search snapshot; changing it requires reviewing a new search.

The supplier receives an account-scoped conversation with an `AGB-` introduction
reference, timestamp, offer/website/connection evidence, request snapshot and RFQ
scope. Buyer and supplier dashboards display the reference and requirements.
Repeated requests with the same command identifier do not create duplicate
messages. Reusing an identifier with different scope is rejected. A different
request for an existing offer conversation must use that conversation rather
than silently replace its original scope. Revised scope can be negotiated in
messages and a new quotation draft; sent quote terms are immutable/versioned.

The supplier's existing quotation workflow records the subtotal, currency,
written scope/terms, expiry and approved supplier-origin checkout URL. The buyer
reviews and explicitly accepts it. Quote acceptance generates a tracked checkout
reference linked to the enquiry, introduction reference, buyer, supplier,
website, quote version, agreed eligible subtotal and commission agreement.
Generic checkout handoff is blocked server-side for wholesale searches in both
SQLite preview and PostgreSQL runtimes. Source/identity links remain visible.

Acceptance does not create a paid order or commission. Existing authenticated
payment/order reporting must confirm the matching items, quantity, currency and
eligible subtotal. Mismatched quote subtotals fail; duplicate payment events do
not accrue commission twice. Confirmed orders are available through the existing
Purchases & reviews view. Buyer-reported purchases help reconciliation but do not
establish independently confirmed payment or payment protection. Supplier tabs
now distinguish accepted quotations from payment.

## Verification

```powershell
node --test backend/test/bulk-rfq.test.mjs backend/test/commerce.test.mjs backend/test/supplier-quotations.test.mjs
npm --prefix mobile run test:buyer:bulk
```

The backend fixture uses isolated in-memory synthetic supplier records and an
explicit test-only commercial approval. Its synthetic payment event does not call
a payment provider. Browser tests use fictional accounts and a fake checkout page;
they exercise the actual buyer API and UI, RFQ, supplier-side reply/quote service,
refresh and acceptance. Tests found and fixed index-based purchase labels that
could display Wholesale while submitting Retail after a form refresh. Modes are
now labelled by their values.

PostgreSQL regression files `shared-enquiries.test.mjs`,
`shared-quotations.test.mjs`, and `shared-commerce.test.mjs` include RFQ replay,
ownership, shared persistence and bulk attribution tests. Run them using the
existing isolated PostgreSQL lab and `backend/integration/run-shared.mjs`.
Never point the integration runner at production. The local acceptance completed
27 core backend tests, 15 shared PostgreSQL tests and 2 browser journeys without
failures/skips. The additional enquiry reliability suite also passed 14 tests.

## Production configuration and commercial limits

- Require supplier verification, accepted website commission terms, reviewed
  attribution and a verified order source under the existing commercial gate.
- Configure the actual supported payment/collection provider and verify its
  authenticated callbacks, refunds and reconciliation. No provider flags or live
  collection mandate were activated by this change.
- Configure/test notifications and email delivery separately; local RFQ tests
  do not deliver real emails.
- Have your commercial agreement reviewed for introduced buyers, existing
  customers, attribution period, off-platform reporting, eligible amounts,
  refunds and disputes. This change does not silently rewrite accepted terms or
  create an unlimited claim over a supplier's customers.
- Do not advertise escrow, guarantees, payment protection or dispute compensation
  without those actual services. No sourcing/subscription fee was added.

Public supplier information can still be used to contact a seller independently.
This workflow records and incentivizes the Agentibe journey; it cannot detect all
undisclosed offline sales or guarantee collection. JSON record fields are additive
and require no new database table; legacy conversations receive a reference
derived from their existing UUID. Commit/deploy and live-provider acceptance are
still separate steps.
