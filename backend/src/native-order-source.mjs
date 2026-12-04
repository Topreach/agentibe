import { createTransport } from "./connections/transport.mjs";
const fail = (m) => Object.assign(Error(m), { status: 409 });
export function decimalMinor(value, currency) {
  if (
    typeof value !== "string" ||
    !/^\d+(?:\.\d+)?$/.test(value) ||
    !/^[A-Z]{3}$/.test(currency)
  )
    throw fail("Order source returned invalid money");
  const digits = new Intl.NumberFormat("en", {
      style: "currency",
      currency,
    }).resolvedOptions().maximumFractionDigits,
    [whole, fraction = ""] = value.split(".");
  if (fraction.slice(digits).replace(/0/g, ""))
    throw fail("Order source money has unsupported precision");
  const number =
    BigInt(whole) * 10n ** BigInt(digits) +
    BigInt(fraction.slice(0, digits).padEnd(digits, "0") || "0");
  if (number > BigInt(Number.MAX_SAFE_INTEGER))
    throw fail("Order amount exceeds supported range");
  return Number(number);
}
const sameId = (actual, claimed, kind) =>
  typeof actual === "string" &&
  (actual === claimed || actual === "gid://shopify/" + kind + "/" + claimed);
export function normaliseWooOrder(data, event, context) {
  if (event.type !== "sale.paid")
    throw fail(
      "Native WooCommerce refund/delivery proof requires manual confirmation or a dedicated confirmation endpoint",
    );
  if (
    String(data?.id) !== event.orderId ||
    !["processing", "completed"].includes(data.status) ||
    !Number.isFinite(Date.parse(data.date_paid_gmt || "")) ||
    typeof data.transaction_id !== "string" ||
    !data.transaction_id.trim() ||
    ["cod", "bacs", "cheque"].includes(data.payment_method)
  )
    throw fail("WooCommerce does not confirm a gateway-paid order");
  if (data.transaction_id !== event.transactionId)
    throw fail("WooCommerce payment transaction differs");
  const reference = data.meta_data?.find((m) =>
    ["agentibe_ref", "_agentibe_ref"].includes(m.key),
  )?.value;
  if (reference !== event.reference)
    throw fail("WooCommerce order referral differs");
  if (!Array.isArray(data.line_items) || data.line_items.length !== 1)
    throw fail(
      "Mixed-basket WooCommerce orders require an explicit attributed-line mapping",
    );
  const line = data.line_items[0],
    expected = context.offer.identity,
    variant = line.variation_id ? String(line.variation_id) : null;
  if (variant !== (expected?.variantId || null))
    throw fail("Purchased WooCommerce variant differs from referral");
  const productId = String(variant ? line.variation_id : line.product_id);
  return {
    schemaVersion: "agentibe-order-confirmation-v1",
    eventType: event.type,
    reference,
    order: {
      orderId: String(data.id),
      transactionId: data.transaction_id,
      paymentStatus: "paid",
      currency: data.currency,
      totalMinor: decimalMinor(data.total, data.currency),
      eligibleMinor: decimalMinor(line.total, data.currency),
      lines: [
        {
          productId,
          ...(context.offer.identity?.variantId
            ? { variantId: context.offer.identity.variantId }
            : {}),
          quantity: line.quantity,
        },
      ],
    },
  };
}
export const shopifyOrderQuery =
  "query AgentibeReadOrder($id: ID!) { order(id: $id) { id displayFinancialStatus cancelledAt currencyCode presentmentCurrencyCode taxesIncluded totalPriceSet { shopMoney { amount currencyCode } presentmentMoney { amount currencyCode } } subtotalPriceSet { shopMoney { amount currencyCode } presentmentMoney { amount currencyCode } } customAttributes { key value } transactions(first: 100) { id kind status test manualPaymentGateway amountSet { shopMoney { amount currencyCode } presentmentMoney { amount currencyCode } } } lineItems(first: 2) { pageInfo { hasNextPage } nodes { quantity product { id } variant { id } taxLines { priceSet { shopMoney { amount currencyCode } presentmentMoney { amount currencyCode } } } } } } }";
export function normaliseShopifyOrder(
  data,
  event,
  context,
  { production = false } = {},
) {
  if (event.type !== "sale.paid")
    throw fail(
      "Native Shopify refund/delivery proof requires manual confirmation or a dedicated confirmation endpoint",
    );
  const order = data?.data?.order;
  if (
    data?.errors?.length ||
    !order ||
    !sameId(order.id, event.orderId, "Order") ||
    order.cancelledAt ||
    order.displayFinancialStatus !== "PAID"
  )
    throw fail("Shopify does not confirm a fully paid order");
  const reference = order.customAttributes?.find(
    (a) => a.key === "agentibe_ref",
  )?.value;
  if (reference !== event.reference)
    throw fail("Shopify order referral differs");
  const transactions = order.transactions;
  if (!Array.isArray(transactions) || transactions.length >= 100)
    throw fail("Shopify transaction coverage is incomplete");
  const captures = transactions.filter(
    (t) => t.status === "SUCCESS" && ["SALE", "CAPTURE"].includes(t.kind),
  );
  if (captures.length !== 1)
    throw fail(
      "Split or multiple Shopify payments require explicit reconciliation",
    );
  const transaction = captures[0];
  if (
    transaction.status !== "SUCCESS" ||
    !["SALE", "CAPTURE"].includes(transaction.kind) ||
    transaction.manualPaymentGateway !== false ||
    typeof transaction.test !== "boolean" ||
    (production && transaction.test) ||
    !sameId(transaction.id, event.transactionId, "OrderTransaction")
  )
    throw fail("Shopify does not confirm this captured payment");
  const currency = event.currency,
    side =
      currency === order.currencyCode
        ? "shopMoney"
        : currency === order.presentmentCurrencyCode
          ? "presentmentMoney"
          : null;
  if (!side)
    throw fail("Shopify order currency does not match the referral currency");
  const total = order.totalPriceSet?.[side],
    subtotal = order.subtotalPriceSet?.[side],
    paid = transaction.amountSet?.[side];
  if (
    total?.currencyCode !== currency ||
    subtotal?.currencyCode !== currency ||
    paid?.currencyCode !== currency ||
    decimalMinor(paid?.amount, currency) !==
      decimalMinor(total?.amount, currency)
  )
    throw fail("Shopify captured amount differs from order total");
  const lines = order.lineItems;
  if (
    lines?.pageInfo?.hasNextPage ||
    !Array.isArray(lines?.nodes) ||
    lines.nodes.length !== 1
  )
    throw fail(
      "Mixed-basket Shopify orders require an attributed-line mapping",
    );
  const line = lines.nodes[0];
  let eligibleMinor = decimalMinor(subtotal.amount, currency);
  if (typeof order.taxesIncluded !== "boolean")
    throw fail("Shopify tax inclusion is unconfirmed");
  if (order.taxesIncluded) {
    if (!Array.isArray(line.taxLines))
      throw fail("Shopify included tax allocation is unconfirmed");
    for (const tax of line.taxLines) {
      const value = tax.priceSet?.[side];
      if (value?.currencyCode !== currency)
        throw fail("Shopify tax currency differs");
      eligibleMinor -= decimalMinor(value.amount, currency);
    }
    if (eligibleMinor < 0)
      throw fail("Shopify tax allocation exceeds the eligible subtotal");
  }
  if (
    context.offer.identity?.variantId &&
    line.variant?.id !== context.offer.identity.variantId
  )
    throw fail("Purchased Shopify variant differs from referral");
  return {
    schemaVersion: "agentibe-order-confirmation-v1",
    eventType: event.type,
    reference,
    order: {
      orderId: event.orderId,
      transactionId: event.transactionId,
      paymentStatus: "captured",
      currency,
      totalMinor: decimalMinor(total.amount, currency),
      eligibleMinor,
      lines: [
        {
          productId: line.product?.id,
          ...(context.offer.identity?.variantId
            ? { variantId: context.offer.identity.variantId }
            : {}),
          quantity: line.quantity,
        },
      ],
    },
  };
}
export async function readNativeOrder(
  config,
  event,
  { integration, runtime, http, signal, production = false } = {},
) {
  const context = runtime.referral(event.reference, integration.account_id),
    send =
      http ||
      createTransport({
        origin: integration.origin,
        maxBytes: 65536,
        timeoutMs: 6000,
      });
  if (config.kind === "shopify_admin") {
    const raw = /^\d{1,30}$/.test(event.orderId)
      ? "gid://shopify/Order/" + event.orderId
      : /^gid:\/\/shopify\/Order\/\d{1,30}$/.test(event.orderId)
        ? event.orderId
        : null;
    if (!raw) throw fail("Invalid Shopify order identifier");
    const response = await send(config.endpoint, {
      method: "POST",
      headers: { "X-Shopify-Access-Token": config.token },
      body: { query: shopifyOrderQuery, variables: { id: raw } },
      signal,
    });
    return normaliseShopifyOrder(response.data, event, context, { production });
  }
  if (config.kind === "woocommerce") {
    if (!/^\d{1,30}$/.test(event.orderId))
      throw fail("Invalid WooCommerce order identifier");
    const url = new URL(config.endpoint + "/" + event.orderId);
    url.searchParams.set(
      "_fields",
      "id,status,date_paid_gmt,payment_method,transaction_id,currency,total,line_items.product_id,line_items.variation_id,line_items.quantity,line_items.total,meta_data.key,meta_data.value",
    );
    const response = await send(url.href, {
      method: "GET",
      headers: {
        Authorization:
          "Basic " +
          Buffer.from(config.username + ":" + config.token).toString("base64"),
      },
      signal,
    });
    return normaliseWooOrder(response.data, event, context);
  }
  throw fail("Unsupported native order source");
}
