import test from "node:test";
import assert from "node:assert/strict";
import {
  decimalMinor,
  normaliseShopifyOrder,
  normaliseWooOrder,
  readNativeOrder,
  shopifyOrderQuery,
} from "../src/native-order-source.mjs";
const reference = "a".repeat(64),
  event = {
    type: "sale.paid",
    reference,
    orderId: "123",
    transactionId: "456",
    currency: "USD",
  },
  context = {
    offer: {
      identity: {
        productId: "gid://shopify/Product/1",
        variantId: "gid://shopify/ProductVariant/2",
      },
    },
  };
const money = (amount, currencyCode = "USD") => ({ amount, currencyCode }),
  bag = (amount, presentment = "9.00") => ({
    shopMoney: money(amount),
    presentmentMoney: money(presentment, "EUR"),
  });
function shopify() {
  return {
    data: {
      order: {
        id: "gid://shopify/Order/123",
        displayFinancialStatus: "PAID",
        cancelledAt: null,
        currencyCode: "USD",
        presentmentCurrencyCode: "EUR",
        taxesIncluded: false,
        totalPriceSet: bag("110.00", "99.00"),
        subtotalPriceSet: bag("100.00", "90.00"),
        customAttributes: [{ key: "agentibe_ref", value: reference }],
        transactions: [
          {
            id: "gid://shopify/OrderTransaction/456",
            kind: "SALE",
            status: "SUCCESS",
            test: false,
            manualPaymentGateway: false,
            amountSet: bag("110.00", "99.00"),
          },
        ],
        lineItems: {
          pageInfo: { hasNextPage: false },
          nodes: [
            {
              quantity: 1,
              product: { id: "gid://shopify/Product/1" },
              variant: { id: "gid://shopify/ProductVariant/2" },
              taxLines: [],
            },
          ],
        },
      },
    },
  };
}
test("native money parsing preserves zero/two/three-decimal currencies without rounding unknown fractions", () => {
  assert.equal(decimalMinor("12.345", "BHD"), 12345);
  assert.equal(decimalMinor("123.00", "JPY"), 123);
  assert.equal(decimalMinor("0.05", "USD"), 5);
  assert.throws(() => decimalMinor("0.001", "USD"), /precision/);
  assert.throws(() => decimalMinor("1e3", "USD"), /invalid money/);
  assert.throws(
    () => decimalMinor("99999999999999999999", "USD"),
    /supported range/,
  );
});
test("Shopify captures match exact order, transaction, variant, referral and presentment currency", () => {
  const data = shopify(),
    result = normaliseShopifyOrder(data, event, context, { production: true });
  assert.equal(result.order.totalMinor, 11000);
  assert.equal(result.order.eligibleMinor, 10000);
  assert.equal(
    normaliseShopifyOrder(data, { ...event, currency: "EUR" }, context).order
      .totalMinor,
    9900,
  );
  data.data.order.transactions.unshift({
    ...data.data.order.transactions[0],
    id: "gid://shopify/OrderTransaction/111",
    kind: "AUTHORIZATION",
  });
  assert.equal(
    normaliseShopifyOrder(data, event, context).order.eligibleMinor,
    10000,
  );
  data.data.order.transactions[1].test = true;
  assert.throws(
    () => normaliseShopifyOrder(data, event, context, { production: true }),
    /captured payment/,
  );
});
test("tax-inclusive Shopify prices exclude item tax from the supplier commission basis", () => {
  const data = shopify();
  data.data.order.taxesIncluded = true;
  data.data.order.lineItems.nodes[0].taxLines = [
    { priceSet: bag("10.00", "9.00") },
  ];
  assert.equal(
    normaliseShopifyOrder(data, event, context).order.eligibleMinor,
    9000,
  );
  assert.equal(
    normaliseShopifyOrder(data, { ...event, currency: "EUR" }, context).order
      .eligibleMinor,
    8100,
  );
  data.data.order.lineItems.nodes[0].taxLines = [{ priceSet: bag("150.00") }];
  assert.throws(() => normaliseShopifyOrder(data, event, context), /exceeds/);
});
test("Shopify unconfirmed money, mixed baskets and unsupported refund/delivery evidence fail closed", () => {
  for (const mutate of [
    (o) => (o.customAttributes = []),
    (o) => (o.lineItems.pageInfo.hasNextPage = true),
    (o) => (o.transactions[0].manualPaymentGateway = true),
    (o) =>
      (o.lineItems.nodes[0].variant.id = "gid://shopify/ProductVariant/other"),
    (o) => (o.transactions[0].amountSet = bag("100.00")),
  ]) {
    const data = shopify();
    mutate(data.data.order);
    assert.throws(() => normaliseShopifyOrder(data, event, context));
  }
  assert.throws(
    () =>
      normaliseShopifyOrder(
        shopify(),
        { ...event, type: "order.fulfilled" },
        context,
      ),
    /manual confirmation/,
  );
});
test("WooCommerce validates paid gateway records and calculates after-discount line subtotal excluding shipping/tax", () => {
  const data = {
      id: 123,
      status: "processing",
      date_paid_gmt: "2026-12-04T10:00:00",
      payment_method: "stripe",
      transaction_id: "456",
      currency: "USD",
      total: "110.00",
      line_items: [
        { product_id: 1, variation_id: 0, quantity: 1, total: "100.00" },
      ],
      meta_data: [{ key: "_agentibe_ref", value: reference }],
    },
    ctx = { offer: { identity: { productId: "1", variantId: null } } };
  assert.equal(normaliseWooOrder(data, event, ctx).order.eligibleMinor, 10000);
  assert.throws(
    () => normaliseWooOrder({ ...data, payment_method: "cod" }, event, ctx),
    /gateway-paid/,
  );
  assert.throws(
    () =>
      normaliseWooOrder({ ...data, transaction_id: "different" }, event, ctx),
    /transaction differs/,
  );
  assert.throws(
    () => normaliseWooOrder({ ...data, meta_data: [] }, event, ctx),
    /referral differs/,
  );
  assert.throws(
    () =>
      normaliseWooOrder(
        { ...data, line_items: [...data.line_items, ...data.line_items] },
        event,
        ctx,
      ),
    /Mixed-basket/,
  );
});
test("native readers use read-only HTTPS requests and never put credentials in URLs or request customer/card fields", async () => {
  const calls = [],
    http = async (url, options) => {
      calls.push({ url, options });
      return { data: shopify() };
    };
  await readNativeOrder(
    {
      kind: "shopify_admin",
      endpoint: "https://store.myshopify.com/admin/api/2026-10/graphql.json",
      token: "fixture-admin-readonly-token",
    },
    event,
    {
      integration: { account_id: "s1", origin: "https://store.myshopify.com" },
      runtime: { referral: () => context },
      http,
      production: true,
    },
  );
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.body.variables.id, "gid://shopify/Order/123");
  assert.ok(!calls[0].url.includes("token"));
  assert.ok(
    !/mutation|customer\s*\{|creditCard|billingAddress/i.test(
      shopifyOrderQuery,
    ),
  );
});
