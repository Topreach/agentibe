# Supplier-site checkout, sale confirmation and commission

Revision: 4 December 2026. This document describes implemented Agentibe code and its remaining external integration requirements.

## Payment model

The buyer pays on the supplier's website. Agentibe does not collect the buyer's purchase money, hold escrow or pay out the seller's proceeds. Agentibe confirms attributed sale evidence, accrues the supplier's agreed commission and separately bills that supplier through its authorised business payment method.

```text
Buyer confirms offer
  → Agentibe issues a website-bound agentibe_ref
  → buyer continues to supplier website
  → supplier retains the reference in its cart/order metadata
  → supplier sends a signed paid-order report
  → approved order source confirms identity, payment and amounts
  → Agentibe records the sale and its agreed commission
  → supplier commission billing follows the accepted terms
```

Browser pixels, a return page, a merchant signature and an unchecked `paid` flag cannot independently accrue commission. A paid order is also not proof of completed delivery.

## Private admin workflow

Open **Admin → Sale confirmation**.

1. Select an operator-published website connection and record the website authority evidence. Create its reporting integration. Copy the generated server-only signing secret once; it is encrypted at rest and excluded from subsequent list responses.
2. Install/configure the reporting hook on that supplier's server and explicitly enable reporting. It must retain `agentibe_ref` in the immutable order metadata. The downloadable reference package provides the HTTP protocol and Node helper, not an automatically installed native Shopify/WooCommerce webhook app.
3. Approve a dedicated read-only order source. Search/catalogue credentials are not automatically reused or given broader permissions.
4. Choose **Test order-source connection** and enter a known supplier order ID. This is a read-only access check; it records no sale or commission. A successful test for the current source revision within the last 24 hours is required when activating commercial referrals. Then check a known report in the queue. The background worker also processes eligible reports in bounded batches, with deadlines, bounded retries and durable review holds.
5. Activate supplier referrals only after the current search test returns a match, website identity/authority is approved, the supplier accepts its terms and authorises its current automatic commission mandate. Production activation requires a live supplier billing mandate. Existing read-only pilots remain available for testing without enabling purchase referrals.

The order source revision is bound to commercial publication. Replacing its token/endpoint or disabling the source/reporting integration blocks commercial discovery until the configuration is approved again. Suspending a supplier stops new discovery while preserving historical order and commission records.

## Available order sources

| Source | Configuration | Automatic confirmation boundary |
| --- | --- | --- |
| Shopify Admin API | Registered `myshopify.com` origin; separate Admin API token with `read_orders`; pinned API `2026-10` | Fully paid, single-offer orders with one successful full SALE/CAPTURE, matching variant/referral/currency; no manual gateway payment; no test payment in production |
| WooCommerce REST | HTTPS `/wp-json/wc/v3/orders` endpoint; read-only consumer key and consumer secret | Gateway-paid, single-offer order with paid date, matching transaction/referral and exact line amount; COD, bank transfer and cheque require review |
| Approved confirmation endpoint | Same-origin HTTPS base endpoint and dedicated read-only bearer token | Paid orders, individual refunds and completed fulfilment according to the explicit contract below |
| Independent operator evidence | Actual order/payment/delivery records with an evidence reference | Explicit manual confirmation; no automatic acceptance of the supplier report as evidence |

Shopify Storefront search tokens do not provide Admin order access. Shopify normally limits order retrieval to the last 60 days without additional approved access. [Shopify order query](https://shopify.dev/docs/api/admin-graphql/latest/queries/order), [order transaction access and payment state](https://shopify.dev/docs/api/admin-graphql/latest/objects/OrderTransaction).

The Shopify reader queries only the order, transaction, reference attributes, product/variant identity and relevant monetary/tax fields. It requests no card details, addresses or customer contact fields. Presentment and shop currency amounts remain distinct; it does not invent an exchange rate. Tax-inclusive subtotals subtract the line's actual tax allocation before calculating eligible commission. [Order subtotal definition](https://shopify.dev/docs/api/admin-graphql/latest/objects/Order), [MoneyBag currencies](https://shopify.dev/docs/api/admin-graphql/latest/objects/MoneyBag), [discounted TaxLine amounts](https://shopify.dev/docs/api/admin-graphql/latest/objects/TaxLine).

WooCommerce uses HTTPS Basic authentication with the dedicated read-only consumer credentials in the header, never in the URL. It reads the actual order record. [Official WooCommerce REST authentication and order API](https://woocommerce.github.io/woocommerce-rest-api-docs/).

Native refund allocation, deposits, split payments, mixed baskets and proof of final delivery are not guessed by these initial native readers. Such reports enter review; use an approved mapped confirmation endpoint or independently verified operator evidence. Native order lookup is not a replacement for installing the merchant's attribution capture/reporting hook.

## Approved confirmation endpoint contract

Agentibe makes a bounded HTTPS `GET` request only for an already signed, website-bound report:

```http
GET /agentibe/v1/orders/order-123?event_type=sale.paid
Authorization: Bearer <dedicated-read-only-order-token>
X-Agentibe-Integration: <registered-integration-id>
```

The base endpoint is operator-approved on the registered supplier origin. Redirects and private-network destinations are rejected. Credentials stay in the header and encrypted server vault. Responses are limited to 64 KiB and six seconds. The source must retrieve its actual order record; it must not echo the reported amounts as if they were verified.

Example paid-order response:

```json
{
  "schemaVersion": "agentibe-order-confirmation-v1",
  "eventType": "sale.paid",
  "reference": "<actual-64-hex-agentibe_ref-from-order-metadata>",
  "order": {
    "orderId": "order-123",
    "transactionId": "actual-captured-transaction-id",
    "paymentStatus": "paid",
    "currency": "USD",
    "totalMinor": 11000,
    "eligibleMinor": 10000,
    "lines": [{"productId": "selected-product-id", "quantity": 1}]
  }
}
```

The illustrative reference placeholder is not a valid token. Actual values must match the signed report and the Agentibe referral, including purchased product, selected variant and quantity. When the referred offer specifies a variant, each paid report/confirmation line must also include its exact `variantId`; a different or missing variant cannot accrue commission. Amounts are exact ISO currency minor units. The eligible item/service subtotal is after discounts and excludes separately stated tax, shipping and customs. The current referral contract supports one selected offer line; do not treat an entire mixed basket as attributed.

For a refund, use `eventType: "sale.refunded"`; Agentibe also supplies `transaction_id` in the lookup query. Return `orderId`, that actual refund `transactionId`, `paymentStatus: "refunded"`, `eligibleRefundMinor` for this refund, and the original `lineRefunds` allocations when the accepted agreement uses category rates. Here `paymentStatus` confirms the specific refund transaction; it does not assert that the whole order was refunded. Refunds use the historical agreed rate. Duplicate events do not repeat the adjustment.

For completed fulfilment, use `eventType: "order.fulfilled"`. Return `orderId`, an actual delivery/service-completion `transactionId`, `paymentStatus: "paid"` or `"captured"`, and `fulfillmentStatus: "completed"`. Dispatch or an unverified supplier delivery checkbox is insufficient. Fulfilment confirmation updates review eligibility without creating another sale or another commission.

All website/account identities are taken from the integration registry. Reports cannot choose another supplier, provider or website. Both paid and refund reports are bound to the exact connection, including two websites belonging to the same company. Orders now retain website and connection identity so refund isolation survives referral expiry.

## Buyer purchases and reviews

The Buyer Bot sidebar includes **Purchases & reviews**. It shows only orders linked to the signed-in buyer, the supplier, item, paid total, purchase state and confirmed fulfilment. Seller commission data and private provider references are excluded.

The owning buyer can submit one review after fulfilment is confirmed. Reviews enter moderation before publication. Another buyer cannot read or review that order. Pending or merely supplier-reported delivery does not unlock a review. Generic buyer activity alerts can notify the buyer when order state changes; notifications contain no private purchase details.

## Validation and current limits

- Automated tests cover signed report → approved order lookup → sale accrual → refund adjustment, source changes, retries, concurrent check limits, website isolation and commercial activation gates.
- An HTTP test covers paid purchase history, blocked premature/foreign-buyer review, confirmed fulfilment, moderated review submission and exclusion of supplier commission fields.
- Native platform reader tests cover exact currency precision, tax-inclusive prices, presentment currency, captured payment, variants, mixed-basket rejection and minimal read-only requests.
- Real Shopify/WooCommerce Admin credentials and a real sandbox checkout have not been used for these new readers. Platform API permissions, merchant reporting installation, metadata capture and actual webhook delivery must still be verified with the merchant.
- These changes do not complete native mobile/desktop binaries, social API integrations or multi-server data-store migration. Those remain separate development stages.

## Revision record

2026-12-04: Added private sale-confirmation operations, native Shopify/WooCommerce paid-order readers, approved endpoint verification, commercial source-version binding, persistent website identity on orders, verified fulfilment and buyer purchases/reviews. Buyer payment processing remains on the supplier website. Production/live commission enablement was not activated by this implementation.

## Verification recorded for this revision

Local application regression: **534 passed**. Connector conformance: **20 passed**. Approved connector inventory: **22 source files matched**. Production dependency audit: **0 known vulnerabilities**. These are local/simulated results, not live merchant or payment-provider certification.

Orders from multiple websites can share the supplier's original order number. New non-primary website purchases use a website-scoped opaque purchase key. Refunds, fulfilment, buyer reviews and commission receipts select the exact purchase; ambiguous legacy order-number-only requests are rejected. Existing primary-site keys remain compatible and historical financial records are not rewritten.

WooCommerce known-order access probes request only the order ID; monetary verification reads a restricted field set. The `_fields` mechanism is documented in the [WordPress REST API global parameters](https://developer.wordpress.org/rest-api/using-the-rest-api/global-parameters/).
