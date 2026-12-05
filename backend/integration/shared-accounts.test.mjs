import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedAccounts } from "../src/shared/accounts.mjs";
import { SharedAuth } from "../src/shared/auth.mjs";
import { createPreviewServer } from "../../scripts/dev-server.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated PostgreSQL test database required.");
const a = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  b = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  first = new SharedAccounts({ store: a }),
  second = new SharedAccounts({ store: b });
await first.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const admin = { role: "admin", id: "fixture-admin" };
async function fixture() {
  const id = "supplier-" + randomUUID(),
    actor = { role: "supplier", id, accountId: id },
    integration = {
      role: "integration",
      id: "verified-fixture-source",
      accountId: id,
    };
  await first.create(
    {
      businessName: "Fixture company",
      website: "https://" + randomUUID() + ".example.com",
      country: "BH",
    },
    actor,
  );
  await first.setAgreement(
    id,
    {
      id: "agreement-1",
      currency: "USD",
      rateBps: 500,
      eligibleBasis: "fixture qualifying subtotal",
      evidenceRef: "fixture-agreement",
    },
    admin,
  );
  const sale = {
    eventId: "paid-1",
    orderId: "order-1",
    referralId: "fixture-ref",
    buyerAccountId: "buyer-" + randomUUID(),
    currency: "USD",
    totalMinor: 10000,
    eligibleMinor: 10000,
    evidenceRef: "verified-source",
    lines: [{ productId: "p1", title: "Fixture item", quantity: 1 }],
  };
  return { id, actor, integration, sale };
}

test("competing paid/refund events create one order and immutable commission entries", async () => {
  const f = await fixture();
  const results = await Promise.all([
    first.recordPaidSale(f.id, f.sale, f.integration),
    second.recordPaidSale(f.id, f.sale, f.integration),
  ]);
  assert.equal(results.filter((value) => value.duplicate === true).length, 1);
  assert.equal((await first.page(f.id, "orders", f.actor)).items.length, 1);
  assert.equal(
    (await first.page(f.id, "commissionLedger", f.actor)).items.length,
    1,
  );
  assert.equal(
    (
      await a.pool.query(
        "SELECT count(*)::integer AS count FROM agentibe_shared_jobs WHERE tenant_id=$1 AND payload->>'title'='Supplier payment confirmed'",
        [f.id],
      )
    ).rows[0].count,
    1,
  );
  await assert.rejects(
    second.recordPaidSale(
      f.id,
      { ...f.sale, totalMinor: 20000 },
      f.integration,
    ),
    /conflicts/,
  );
  const refund = {
    eventId: "refund-1",
    eligibleRefundMinor: 4000,
    evidenceRef: "verified-refund",
  };
  await Promise.all([
    first.refund(f.id, f.sale.orderId, refund, f.integration),
    second.refund(f.id, f.sale.orderId, refund, f.integration),
  ]);
  const ledger = (await first.page(f.id, "commissionLedger", f.actor)).items;
  assert.equal(ledger.length, 2);
  assert.deepEqual(
    ledger.map((row) => row.amountMinor).sort((x, y) => x - y),
    [-200, 500],
  );
  assert.equal(
    (await first.summary(f.id, f.actor)).currencies[0].outstandingMinor,
    "300",
  );
});

test("rate snapshots, commission receipts and refund reversals remain exact across repository instances", async () => {
  const f = await fixture();
  await first.recordPaidSale(f.id, f.sale, f.integration);
  await second.recordCommissionPayment(
    f.id,
    f.sale.orderId,
    {
      eventId: "collect-1",
      provider: "fixture-provider",
      transactionRef: "receipt-1",
      currency: "USD",
      amountMinor: 500,
      type: "collection",
      evidenceRef: "verified-receipt",
    },
    f.integration,
  );
  await first.setAgreement(
    f.id,
    {
      id: "new-rate",
      currency: "USD",
      rateBps: 1000,
      eligibleBasis: "new fixture subtotal",
      evidenceRef: "new-agreement",
    },
    admin,
  );
  await second.refund(
    f.id,
    f.sale.orderId,
    {
      eventId: "refund-1",
      eligibleRefundMinor: 4000,
      evidenceRef: "verified-refund",
    },
    f.integration,
  );
  const order = (await first.page(f.id, "orders", f.actor)).items[0];
  assert.equal(order.agreement.rateBps, 500);
  assert.equal(order.commissionMinor, 300);
  assert.equal(order.buyerAccountId, undefined);
  assert.equal(
    (await first.summary(f.id, f.actor)).currencies[0].reversalDueMinor,
    "200",
  );
  const reversal = {
    eventId: "reverse-1",
    provider: "fixture-provider",
    transactionRef: "reversal-1",
    currency: "USD",
    amountMinor: 200,
    type: "reversal",
    evidenceRef: "verified-reversal",
  };
  await Promise.all([
    first.recordCommissionPayment(
      f.id,
      f.sale.orderId,
      reversal,
      f.integration,
    ),
    second.recordCommissionPayment(
      f.id,
      f.sale.orderId,
      reversal,
      f.integration,
    ),
  ]);
  const summary = (await first.summary(f.id, f.actor)).currencies[0];
  assert.equal(summary.collectedMinor, "300");
  assert.equal(summary.reversalDueMinor, "0");
  assert.equal(summary.outstandingMinor, "0");
  await assert.rejects(
    first.recordCommissionPayment(
      f.id,
      f.sale.orderId,
      {
        ...reversal,
        eventId: "bad-reverse",
        transactionRef: "bad-reverse",
        amountMinor: 500,
      },
      f.integration,
    ),
    /exceeds/,
  );
});

test("same order numbers on separate websites keep refunds, fulfilment and reviews isolated", async () => {
  const f = await fixture(),
    buyer = {
      role: "buyer",
      id: f.sale.buyerAccountId,
      accountId: f.sale.buyerAccountId,
    };
  const one = await first.recordPaidSale(
      f.id,
      { ...f.sale, websiteId: "site-a" },
      f.integration,
    ),
    two = await second.recordPaidSale(
      f.id,
      { ...f.sale, eventId: "paid-2", websiteId: "site-b" },
      f.integration,
    );
  assert.notEqual(one.key, two.key);
  await assert.rejects(
    first.refund(
      f.id,
      f.sale.orderId,
      {
        eventId: "ambiguous",
        eligibleRefundMinor: 100,
        evidenceRef: "verified",
      },
      f.integration,
    ),
    /ambiguous/,
  );
  await first.refund(
    f.id,
    f.sale.orderId,
    {
      eventId: "refund-a",
      websiteId: "site-a",
      eligibleRefundMinor: 1000,
      evidenceRef: "verified",
    },
    f.integration,
  );
  await assert.rejects(
    first.addReview(
      f.id,
      f.sale.orderId,
      { websiteId: "site-a", rating: 5, text: "Too early" },
      buyer,
    ),
    /Completed/,
  );
  await second.markFulfillment(
    f.id,
    f.sale.orderId,
    { websiteId: "site-a", evidenceRef: "verified-completion" },
    f.integration,
  );
  const review = await first.addReview(
    f.id,
    f.sale.orderId,
    { websiteId: "site-a", rating: 5, text: "Delivered" },
    buyer,
  );
  await second.moderateReview(
    review.id,
    { status: "published", reason: "Policy checked" },
    admin,
  );
  const reviews = await first.page(f.id, "reviews", f.actor);
  assert.equal(reviews.items.length, 1);
  assert.equal(reviews.items[0].orderKey, one.key);
  const orders = (await first.page(f.id, "orders", admin)).items;
  assert.equal(orders.find((o) => o.key === two.key).commissionMinor, 500);
  assert.equal(orders.find((o) => o.key === one.key).commissionMinor, 450);
  await assert.rejects(
    first.page(f.id, "orders", {
      role: "supplier",
      id: "other",
      accountId: "other",
    }),
    /access denied/,
  );
});

test("failure after order/ledger writes rolls the complete financial transaction back", async () => {
  const f = await fixture();
  const failing = new SharedAccounts({
    store: {
      pool: a.pool,
      enqueue: (...args) => a.enqueue(...args),
      transaction: (fn) =>
        a.transaction((client) =>
          fn({
            query: (sql, ...args) => {
              if (sql.startsWith("INSERT INTO agentibe_account_audit"))
                throw Error("fixture_write_failure");
              return client.query(sql, ...args);
            },
          }),
        ),
    },
  });
  await assert.rejects(
    failing.recordPaidSale(f.id, f.sale, f.integration),
    /fixture_write_failure/,
  );
  assert.equal((await first.page(f.id, "orders", f.actor)).items.length, 0);
  assert.equal(
    (await first.page(f.id, "commissionLedger", f.actor)).items.length,
    0,
  );
  assert.deepEqual((await first.summary(f.id, f.actor)).currencies, []);
  assert.equal(
    (
      await a.pool.query(
        "SELECT count(*)::integer AS count FROM agentibe_shared_jobs WHERE tenant_id=$1",
        [f.id],
      )
    ).rows[0].count,
    0,
  );
  assert.equal(
    (
      await a.pool.query(
        "SELECT count(*)::integer AS count FROM agentibe_account_events WHERE supplier_id=$1",
        [f.id],
      )
    ).rows[0].count,
    0,
  );
  await second.recordPaidSale(f.id, f.sale, f.integration);
  assert.equal((await first.page(f.id, "orders", f.actor)).items.length, 1);
});

test("buyer order/review HTTP handlers use shared storage and enforce authenticated purchase ownership", async () => {
  const auth = new SharedAuth({ store: a, role: "buyer" });
  await auth.migrate();
  const account = await auth.enter(
    "signup",
    {
      email: randomUUID() + "@example.com",
      password: "fixture-password-long-enough-for-http",
    },
    "orders-http-fixture",
  );
  const f = await fixture();
  f.sale.buyerAccountId = account.user.id;
  const paid = await first.recordPaidSale(f.id, f.sale, f.integration);
  await first.markFulfillment(
    f.id,
    f.sale.orderId,
    { evidenceRef: "verified-completion" },
    f.integration,
  );
  const server = createPreviewServer({
    buyerService: auth,
    accountService: second,
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = "http://127.0.0.1:" + server.address().port,
      cookie = "agentibe_buyer_session=" + account.token;
    const page = await fetch(origin + "/api/buyer-orders", {
      headers: { Cookie: cookie },
    });
    assert.equal(page.status, 200);
    const data = await page.json();
    assert.equal(data.orders[0].key, paid.key);
    assert.equal(data.page.hasMore, false);
    assert.equal(data.orders[0].buyerAccountId, undefined);
    const response = await fetch(origin + "/api/buyer-orders", {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({
        action: "review",
        orderKey: paid.key,
        rating: 4,
        text: "As described",
        confirm: true,
      }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).review.status, "pending_moderation");
    await assert.rejects(
      first.orderForBuyer(paid.key, "unrelated-buyer"),
      (e) => e.status === 404,
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("order and ledger database pages remain bounded while different orders write concurrently", async () => {
  const f = await fixture();
  await Promise.all(
    Array.from({ length: 31 }, (_, i) =>
      first.recordPaidSale(
        f.id,
        { ...f.sale, eventId: "paid-" + i, orderId: "order-" + i },
        f.integration,
      ),
    ),
  );
  const page = await first.page(f.id, "orders", f.actor),
    next = await second.page(f.id, "orders", f.actor, {
      cursor: page.page.nextCursor,
    });
  assert.equal(page.items.length, 25);
  assert.equal(next.items.length, 6);
  assert.equal(
    new Set([...page.items, ...next.items].map((o) => o.key)).size,
    31,
  );
  assert.equal(
    (await first.summary(f.id, f.actor)).currencies[0].commissionMinor,
    "15500",
  );
});

test("shared activation policy blocks uncollected commission and restores readiness after a verified receipt", async () => {
  const f = await fixture();
  await first.attachConnection(f.id, "connection-1", f.actor);
  const fingerprint = await first.agreementFingerprint(f.id);
  await first.acceptCommissionAgreement(
    f.id,
    { agreementFingerprint: fingerprint },
    f.actor,
  );
  await first.recordCommissionCollectionSetup(
    f.id,
    {
      provider: "fixture",
      providerAccountRef: "fixture-account",
      eventId: "setup-1",
      mode: "deduct_at_checkout",
      status: "verified",
      evidenceRef: "verified-setup",
      agreementFingerprint: fingerprint,
    },
    f.integration,
  );
  assert.equal((await second.commissionPolicy(f.id)).ready, true);
  await first.approve(
    f.id,
    {
      authorityRef: "verified-owner",
      connectionId: "connection-1",
      acceptanceRef: "verified-connector",
    },
    admin,
  );
  await first.recordPaidSale(f.id, f.sale, f.integration);
  assert.ok(
    (await second.commissionPolicy(f.id)).reasons.includes(
      "uncollected_commission",
    ),
  );
  await assert.rejects(
    second.approve(
      f.id,
      {
        authorityRef: "verified-owner",
        connectionId: "connection-1",
        acceptanceRef: "verified-connector",
      },
      admin,
    ),
    /commission/,
  );
  await second.recordCommissionPayment(
    f.id,
    f.sale.orderId,
    {
      eventId: "collect-1",
      provider: "fixture",
      transactionRef: "receipt-1",
      currency: "USD",
      amountMinor: 500,
      type: "collection",
      evidenceRef: "verified-receipt",
    },
    f.integration,
  );
  assert.equal((await first.commissionPolicy(f.id)).ready, true);
});

test("supplier-invoice credit limits use shared totals and refunds do not erase the original accrual", async () => {
  const f = await fixture(),
    fingerprint = await first.agreementFingerprint(f.id);
  await first.acceptCommissionAgreement(
    f.id,
    { agreementFingerprint: fingerprint },
    f.actor,
  );
  const proposal = await first.configureSupplierBilling(
    f.id,
    {
      id: "monthly-fixture",
      evidenceRef: "verified-billing-terms",
      cycle: "monthly",
      netDays: 15,
      reviewDays: 7,
      creditLimits: [{ currency: "USD", amountMinor: 1000 }],
    },
    admin,
  );
  await first.acceptSupplierBilling(
    f.id,
    {
      termsFingerprint: proposal.termsFingerprint,
      agreementFingerprint: fingerprint,
    },
    f.actor,
  );
  assert.equal((await first.commissionPolicy(f.id)).ready, true);
  await Promise.all([
    first.recordPaidSale(f.id, f.sale, f.integration),
    second.recordPaidSale(
      f.id,
      { ...f.sale, eventId: "paid-2", orderId: "order-2" },
      f.integration,
    ),
  ]);
  assert.ok(
    (await first.commissionPolicy(f.id)).reasons.includes(
      "billing_credit_limit_reached",
    ),
  );
  await first.refund(
    f.id,
    f.sale.orderId,
    {
      eventId: "refund-full",
      eligibleRefundMinor: 10000,
      evidenceRef: "verified-refund",
    },
    f.integration,
  );
  assert.equal((await second.commissionPolicy(f.id)).ready, true);
  assert.equal(
    (await first.summary(f.id, f.actor)).currencies[0].outstandingMinor,
    "500",
  );
  const ledger = (await first.page(f.id, "commissionLedger", f.actor)).items;
  assert.deepEqual(
    ledger.map((entry) => entry.amountMinor).sort((a, b) => a - b),
    [-500, 500, 500],
  );
});

test("the database enforces canonical website uniqueness across independent accounts", async () => {
  const f = await fixture(),
    profile = (await first.account(f.id)).profile,
    id = "supplier-" + randomUUID();
  await assert.rejects(
    second.create(
      { ...profile, website: profile.website + "/" },
      { role: "supplier", id, accountId: id },
    ),
    (e) => e.status === 409,
  );
  await assert.rejects(second.account(id), (e) => e.status === 404);
});

test("verified supplier invoices enforce overdue restrictions, event replay and monotonic status updates", async () => {
  const f = await fixture(),
    fingerprint = await first.agreementFingerprint(f.id);
  await first.acceptCommissionAgreement(
    f.id,
    { agreementFingerprint: fingerprint },
    f.actor,
  );
  const proposal = await first.configureSupplierBilling(
    f.id,
    {
      id: "invoice-fixture",
      evidenceRef: "verified-terms",
      cycle: "monthly",
      netDays: 15,
      reviewDays: 7,
      creditLimits: [{ currency: "USD", amountMinor: 10000 }],
    },
    admin,
  );
  await first.acceptSupplierBilling(
    f.id,
    {
      termsFingerprint: proposal.termsFingerprint,
      agreementFingerprint: fingerprint,
    },
    f.actor,
  );
  const invoice = {
    eventId: "invoice-open",
    invoiceId: "invoice-1",
    provider: "fixture",
    evidenceRef: "verified-invoice",
    currency: "USD",
    remainingMinor: 500,
    status: "open",
    dueAt: "2026-01-01T00:00:00.000Z",
    occurredAt: "2026-01-01T00:00:00.000Z",
  };
  await first.recordSupplierInvoice(f.id, invoice, f.integration);
  assert.ok(
    (await second.commissionPolicy(f.id)).reasons.includes(
      "supplier_invoice_overdue",
    ),
  );
  assert.equal(
    (await second.recordSupplierInvoice(f.id, invoice, f.integration))
      .duplicate,
    true,
  );
  await assert.rejects(
    first.recordSupplierInvoice(
      f.id,
      { ...invoice, remainingMinor: 1000 },
      f.integration,
    ),
    /conflicts/,
  );
  await second.recordSupplierInvoice(
    f.id,
    {
      ...invoice,
      eventId: "invoice-paid",
      remainingMinor: 0,
      status: "paid",
      occurredAt: "2026-01-02T00:00:00.000Z",
    },
    f.integration,
  );
  assert.equal((await first.commissionPolicy(f.id)).ready, true);
  await assert.rejects(
    first.recordSupplierInvoice(
      f.id,
      { ...invoice, eventId: "invoice-stale" },
      f.integration,
    ),
    /Out-of-order/,
  );
  const rows = (await first.page(f.id, "supplierInvoices", f.actor)).items;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "paid");
});

test("category agreements and accepted referral fingerprints survive database round trips", async () => {
  const id = "supplier-" + randomUUID(),
    actor = { role: "supplier", id, accountId: id },
    integration = { role: "integration", id: "verified-source", accountId: id };
  const url = "https://" + randomUUID() + ".example.com";
  await first.create(
    { businessName: "Service fixture", website: url, country: "BH" },
    actor,
  );
  const draft = {
    websites: [
      {
        id: "website-service",
        url,
        assessment: {
          website: url,
          ai: {
            status: "completed",
            categories: [
              {
                category: "services",
                quote: "Web development and hosting",
                sourceUrl: url,
              },
            ],
            claims: ["Web development", "Cloud hosting"].map((value) => ({
              field: "service_categories",
              value,
              quote: value,
              sourceUrl: url,
            })),
          },
        },
      },
    ],
  };
  await first.refreshCategoryCommission(id, draft, integration);
  const fingerprint = await second.agreementFingerprint(id);
  await first.acceptCommissionAgreement(
    id,
    { agreementFingerprint: fingerprint },
    actor,
  );
  assert.equal((await second.commissionPolicy(id)).agreementAccepted, true);
  const snapshot = (await second.account(id)).agreement;
  const event = {
    eventId: "paid-1",
    orderId: "order-1",
    websiteId: "website-service",
    referralId: "verified-referral",
    buyerAccountId: "buyer-" + randomUUID(),
    evidenceRef: "verified-paid-order",
    agreementFingerprint: fingerprint,
    currency: "EUR",
    totalMinor: 25000,
    eligibleMinor: 20000,
    lines: [
      {
        lineId: "line-web",
        productId: "web-project",
        title: "Web development",
        quantity: 1,
        websiteId: "website-service",
        category: "services",
        groupId: "web_development",
        mode: "Retail",
        eligibleMinor: 10000,
      },
      {
        lineId: "line-host",
        productId: "hosting",
        title: "Cloud hosting",
        quantity: 1,
        websiteId: "website-service",
        category: "services",
        groupId: "cloud_hosting",
        mode: "Retail",
        eligibleMinor: 10000,
      },
    ],
  };
  const paid = await first.recordPaidSale(id, event, integration, {
    agreementSnapshot: snapshot,
    agreementFingerprint: fingerprint,
  });
  assert.equal(paid.commissionMinor, 800);
  const stored = await second.orderForBuyer(paid.key, event.buyerAccountId);
  assert.equal(JSON.stringify(stored.agreement), JSON.stringify(snapshot));
  await second.refund(
    id,
    event.orderId,
    {
      websiteId: "website-service",
      eventId: "refund-1",
      eligibleRefundMinor: 5000,
      lineRefunds: [{ lineId: "line-web", eligibleRefundMinor: 5000 }],
      evidenceRef: "verified-line-refund",
    },
    integration,
  );
  assert.equal(
    (await first.summary(id, actor)).currencies[0].commissionMinor,
    "550",
  );
});

test("financial summaries stay exact beyond JavaScript safe aggregate range and reconcile against orders and ledger", async () => {
  const f = await fixture(),
    amount = Number.MAX_SAFE_INTEGER;
  await Promise.all(
    Array.from({ length: 21 }, (_, i) =>
      first.recordPaidSale(
        f.id,
        {
          ...f.sale,
          eventId: "large-paid-" + i,
          orderId: "large-order-" + i,
          totalMinor: amount,
          eligibleMinor: amount,
        },
        f.integration,
      ),
    ),
  );
  const expected = ((BigInt(amount) * 500n + 5000n) / 10000n) * 21n;
  const totals = (await second.summary(f.id, f.actor)).currencies[0];
  assert.equal(totals.commissionMinor, String(expected));
  assert.ok(expected > BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal((await first.reconcile(f.id, admin)).verified, true);
  await assert.rejects(first.reconcile(f.id, f.actor), /Admin permission/);
  await a.pool.query(
    "UPDATE agentibe_account_totals SET commission=commission+1 WHERE supplier_id=$1",
    [f.id],
  );
  const mismatch = await second.reconcile(f.id, admin);
  assert.equal(mismatch.verified, false);
  assert.ok(mismatch.differences.some((d) => d.field === "commission"));
  assert.equal(
    (await first.summary(f.id, f.actor)).currencies[0].commissionMinor,
    String(expected + 1n),
  );
});
