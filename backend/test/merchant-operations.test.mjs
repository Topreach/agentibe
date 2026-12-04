import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, createHash } from "node:crypto";
import { SupplierAccounts } from "../src/accounts.mjs";
import { SupplierDashboard } from "../src/supplier-dashboard.mjs";
import { CommerceRuntime } from "../src/commerce.mjs";
import { MerchantAttribution } from "../src/merchant-attribution.mjs";
import { MerchantOperations } from "../src/merchant-operations.mjs";
const admin = { id: "operator", role: "admin" },
  owner = { id: "supplier-owner", accountId: "s1", role: "supplier" };
async function fixture() {
  let now = Date.now(),
    payload = null,
    failure = null;
  const accounts = new SupplierAccounts(),
    dashboard = new SupplierDashboard({ file: ":memory:" }),
    runtime = new CommerceRuntime({
      accounts,
      dashboard,
      clock: () => now,
      siteReader: () => null,
    });
  await accounts.create(
    {
      businessName: "Supplier",
      website: "https://supplier.example.com",
      country: "BH",
    },
    owner,
  );
  await accounts.setAgreement(
    "s1",
    {
      id: "rate-v1",
      currency: "USD",
      rateBps: 500,
      eligibleBasis: "After discounts before shipping and tax",
      evidenceRef: "fixture",
    },
    admin,
  );
  for (const [id, site] of [
    ["c1", "site1"],
    ["c2", "site2"],
  ])
    runtime.db
      .prepare("INSERT INTO commerce_connections VALUES(?,?,?,?,?,?,?,?,?,?,?)")
      .run(
        id,
        "s1",
        site,
        "primary",
        "BH",
        "",
        0,
        JSON.stringify({ baseUrl: "https://supplier.example.com" }),
        "fingerprint",
        "operator",
        "fixture",
      );
  const reference = "a".repeat(64),
    context = {
      destination: "https://supplier.example.com/product",
      connectionId: "c1",
      websiteId: "site1",
      accountId: "s1",
      buyerAccountId: "buyer",
      offer: {
        identity: { productId: "p1" },
        title: "Chair",
        price: { currency: "USD" },
      },
      request: { category: "goods", mode: "Retail", quantity: 1 },
      agreement: accounts.account("s1").agreement,
      fingerprint: accounts.agreementFingerprint("s1"),
    };
  runtime.db
    .prepare("INSERT INTO commerce_referrals VALUES(?,?,?,?,?)")
    .run(
      createHash("sha256").update(reference).digest("hex"),
      "session",
      "s1",
      JSON.stringify(context),
      now + 86400000,
    );
  const attribution = new MerchantAttribution(runtime),
    created = [],
    calls = [],
    ops = new MerchantOperations({
      runtime,
      attribution,
      clock: () => now,
      http: async (url, options) => {
        calls.push({ url, options });
        if (failure) throw failure;
        return { data: payload };
      },
    }),
    setup = ops.provision(
      {
        supplierId: "s1",
        connectionId: "c1",
        confirm: true,
        evidenceRef: "Ownership checked",
      },
      admin,
    );
  created.push(setup);
  attribution.setEnabled(setup.id, true, admin);
  ops.configureSource(
    {
      integrationId: setup.id,
      confirm: true,
      endpoint: "https://supplier.example.com/agentibe/orders",
      token: "dedicated-readonly-order-secret-fixture",
      evidenceRef: "Authorised read-only platform source",
    },
    admin,
  );
  const event = {
    eventId: "sale1",
    type: "sale.paid",
    reference,
    orderId: "order1",
    transactionId: "payment1",
    currency: "USD",
    totalMinor: 11000,
    eligibleMinor: 10000,
    lines: [{ productId: "p1", quantity: 1 }],
  };
  const receive = async (
    value = event,
    id = setup.id,
    secret = setup.signingSecret,
  ) => {
    const raw = Buffer.from(JSON.stringify(value)),
      timestamp = String(Math.floor(now / 1000)),
      signature = createHmac("sha256", secret)
        .update(timestamp + ".")
        .update(raw)
        .digest("hex");
    return attribution.receive(id, raw, { timestamp, signature });
  };
  return {
    accounts,
    dashboard,
    runtime,
    attribution,
    ops,
    setup,
    event,
    calls,
    reference,
    receive,
    setPayload: (v) => (payload = v),
    setFailure: (v) => (failure = v),
    advance: (n) => (now += n),
    close() {
      runtime.close();
      dashboard.close();
    },
  };
}
test("approved order lookup confirms a signed report once and accrues only supplier commission", async () => {
  const f = await fixture();
  try {
    const report = await f.receive();
    assert.equal(report.commissionRecorded, false);
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      eventType: "sale.paid",
      reference: f.reference,
      order: { ...f.event, paymentStatus: "paid" },
    });
    assert.equal((await f.ops.processBatch()).processed, 1);
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .commissionMinor,
      500,
    );
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .connectionId,
      "c1",
    );
    assert.equal(f.accounts.data.commissionPayments, undefined);
    assert.equal((await f.ops.processBatch()).processed, 0);
    assert.equal(f.calls[0].options.method, "GET");
    assert.match(f.calls[0].url, /\/orders\/order1\?event_type=sale.paid/);
    const view = JSON.stringify(f.ops.snapshot(admin));
    assert.ok(!view.includes(f.reference));
    assert.ok(!view.includes(f.setup.signingSecret));
    assert.ok(!view.includes("dedicated-readonly-order-secret-fixture"));
    assert.equal(f.ops.snapshot(admin).buyerPaymentsProcessed, false);
  } finally {
    f.close();
  }
});
test("order-source identity mismatch holds the report without earning commission; manual confirmation requires explicit approval", async () => {
  const f = await fixture();
  try {
    const r = await f.receive();
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      eventType: "sale.paid",
      reference: "b".repeat(64),
      order: { ...f.event, paymentStatus: "paid" },
    });
    await f.ops.processBatch();
    assert.equal(f.ops.snapshot(admin).events[0].checkStatus, "needs_review");
    assert.equal(f.accounts.data.ledger.length, 0);
    await assert.rejects(
      f.ops.manualConfirm(
        {
          eventId: r.id,
          order: { ...f.event, paymentStatus: "paid" },
          evidenceRef: "Provider console checked",
        },
        admin,
      ),
      /Confirm/,
    );
    await f.ops.manualConfirm(
      {
        eventId: r.id,
        confirm: true,
        order: { ...f.event, paymentStatus: "paid" },
        evidenceRef: "Provider console receipt payment1",
      },
      admin,
    );
    assert.equal(f.accounts.data.ledger.length, 1);
  } finally {
    f.close();
  }
});
test("temporary order API failure is retried boundedly and source rotation rejects an in-flight response", async () => {
  const f = await fixture();
  try {
    await f.receive();
    f.setFailure(Object.assign(Error("Timeout"), { code: "timeout" }));
    await f.ops.processBatch();
    assert.equal(f.ops.snapshot(admin).events[0].checkStatus, "retry");
    assert.equal((await f.ops.processBatch()).processed, 0);
    f.advance(120001);
    f.setFailure(null);
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      eventType: "sale.paid",
      reference: f.reference,
      order: { ...f.event, paymentStatus: "paid" },
    });
    const send = f.ops.http;
    f.ops.http = async (...args) => {
      const value = await send(...args);
      f.ops.configureSource(
        {
          integrationId: f.setup.id,
          confirm: true,
          endpoint: "https://supplier.example.com/agentibe/orders",
          token: "a-new-readonly-secret-for-this-site",
          evidenceRef: "New source revision reviewed",
        },
        admin,
      );
      return value;
    };
    await f.ops.processBatch();
    assert.equal(f.accounts.data.ledger.length, 0);
    assert.equal(f.ops.snapshot(admin).events[0].checkStatus, "needs_review");
  } finally {
    f.close();
  }
});
test("paid and refunded reports cannot borrow a referral from another website of the same company", async () => {
  const f = await fixture();
  try {
    const other = f.ops.provision(
      {
        supplierId: "s1",
        connectionId: "c2",
        confirm: true,
        evidenceRef: "Second website fixture",
      },
      admin,
    );
    f.attribution.setEnabled(other.id, true, admin);
    await assert.rejects(
      f.receive(f.event, other.id, other.signingSecret),
      /another supplier website/,
    );
    const r = await f.receive();
    await f.ops.manualConfirm(
      {
        eventId: r.id,
        confirm: true,
        order: { ...f.event, paymentStatus: "paid" },
        evidenceRef: "Verified fixture",
      },
      admin,
    );
    f.runtime.db.prepare("DELETE FROM commerce_referrals").run();
    const refund = {
      eventId: "refund1",
      type: "sale.refunded",
      reference: f.reference,
      orderId: "order1",
      transactionId: "refund-payment1",
      eligibleRefundMinor: 5000,
    };
    await assert.rejects(
      f.receive(refund, other.id, other.signingSecret),
      /another supplier website/,
    );
    const record = await f.receive(refund);
    await f.ops.manualConfirm(
      {
        eventId: record.id,
        confirm: true,
        order: { ...refund, paymentStatus: "refunded" },
        evidenceRef: "Verified refund receipt",
      },
      admin,
    );
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .commissionMinor,
      250,
    );
  } finally {
    f.close();
  }
});
test("commercial source binding pauses after configuration changes; approval enforces commission mandate and admin access", async () => {
  const f = await fixture();
  try {
    const row = {
      id: "c1",
      account_id: "s1",
      config: JSON.stringify({
        baseUrl: "https://supplier.example.com",
        orderVerification: { integrationId: f.setup.id, revision: 1 },
      }),
    };
    assert.equal(f.ops.commercialCurrent(row), true);
    f.ops.disableSource(f.setup.id, admin);
    assert.equal(f.ops.commercialCurrent(row), false);
    assert.throws(() => f.ops.snapshot(owner), /Admin/);
    await assert.rejects(
      f.ops.activate({ integrationId: f.setup.id, confirm: true }, admin),
      /read-only order/,
    );
    f.ops.configureSource(
      {
        integrationId: f.setup.id,
        confirm: true,
        endpoint: "https://supplier.example.com/orders",
        token: "dedicated-another-readonly-secret-token",
        evidenceRef: "New review",
      },
      admin,
    );
    assert.equal(f.ops.commercialCurrent(row), false);
    await assert.rejects(
      f.ops.activate({ integrationId: f.setup.id, confirm: true }, admin),
      /commission billing/,
    );
    assert.throws(
      () =>
        f.ops.configureSource(
          {
            integrationId: f.setup.id,
            confirm: true,
            endpoint: "https://attacker.example/orders",
            token: "dedicated-another-readonly-secret-token",
            evidenceRef: "fixture",
          },
          admin,
        ),
      /supplier website origin/,
    );
  } finally {
    f.close();
  }
});

test("verified fulfilment unlocks the owning buyer review through HTTP without showing supplier commission", async () => {
  const f = await fixture(),
    { BuyerAuth } = await import("../src/buyer-auth.mjs"),
    { createPreviewServer } = await import("../../scripts/dev-server.mjs"),
    buyers = new BuyerAuth({ file: ":memory:" });
  for (const id of ["buyer", "other"])
    buyers.db
      .prepare("INSERT INTO buyer_users VALUES(?,?,?,?,?,?,?)")
      .run(id, id + "@buyer.example", "salt", "hash", null, 1, Date.now());
  const own = buyers.issue({
      id: "buyer",
      email: "buyer@buyer.example",
      email_verified: 1,
    }),
    other = buyers.issue({
      id: "other",
      email: "other@buyer.example",
      email_verified: 1,
    }),
    server = createPreviewServer({
      buyerService: buyers,
      accountService: f.accounts,
      dashboardService: f.dashboard,
      commerceService: f.runtime,
      merchantService: f.attribution,
    });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port,
    call = (input, token = own.token, requestOrigin = origin) =>
      fetch(origin + "/api/buyer-orders", {
        method: input ? "POST" : "GET",
        headers: {
          Cookie: "agentibe_buyer_session=" + token,
          Origin: requestOrigin,
          ...(input ? { "Content-Type": "application/json" } : {}),
        },
        body: input ? JSON.stringify(input) : undefined,
      });
  try {
    assert.equal((await (await call()).json()).orders.length, 0);
    await f.receive();
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      eventType: "sale.paid",
      reference: f.reference,
      order: { ...f.event, paymentStatus: "paid" },
    });
    await f.ops.processBatch();
    const body = await (await call()).json();
    assert.equal(body.orders[0].fulfillment, "unconfirmed");
    assert.ok(!JSON.stringify(body).includes("commission"));
    const review = {
      action: "review",
      orderKey: f.accounts.purchaseKey("s1", "order1", "site1"),
      rating: 5,
      text: "The supplied chair arrived as agreed.",
      confirm: true,
    };
    assert.equal((await call(review)).status, 400);
    const fulfilled = {
      eventId: "fulfilled1",
      type: "order.fulfilled",
      reference: f.reference,
      orderId: "order1",
      transactionId: "delivery-proof1",
    };
    await f.receive(fulfilled);
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      eventType: "order.fulfilled",
      reference: f.reference,
      order: {
        orderId: "order1",
        transactionId: "delivery-proof1",
        paymentStatus: "paid",
        fulfillmentStatus: "completed",
      },
    });
    await f.ops.processBatch();
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .fulfillment,
      "confirmed",
    );
    assert.equal(f.accounts.data.ledger.length, 1);
    assert.equal(
      (await call(review, own.token, "https://attacker.example")).status,
      403,
    );
    assert.equal((await call(review, other.token)).status, 404);
    const accepted = await call(review);
    assert.equal(accepted.status, 200);
    assert.equal((await accepted.json()).review.status, "pending_moderation");
    assert.equal((await call(review)).status, 400);
    assert.equal(f.accounts.publicSupplierReviews("s1").reviews.length, 0);
    await f.accounts.moderateReview(
      f.accounts.purchaseKey("s1", "order1", "site1"),
      { status: "published", reason: "Verified purchase reviewed" },
      admin,
    );
    assert.equal(f.accounts.publicSupplierReviews("s1").reviews[0].rating, 5);
    assert.ok(
      f.dashboard
        .rows("s1", "buyer_order_update")
        .some((r) => r.type === "order.fulfilled"),
    );
  } finally {
    await new Promise((r) => server.close(r));
    buyers.close();
    f.close();
  }
});
test("a supplier-reported delivery flag alone never unlocks a completed-purchase review", async () => {
  const f = await fixture();
  try {
    const paid = await f.receive();
    await f.ops.manualConfirm(
      {
        eventId: paid.id,
        confirm: true,
        order: { ...f.event, paymentStatus: "paid" },
        evidenceRef: "Provider payment checked",
      },
      admin,
    );
    const fulfilled = {
        eventId: "fulfilled1",
        type: "order.fulfilled",
        reference: f.reference,
        orderId: "order1",
        transactionId: "delivery-proof1",
      },
      r = await f.receive(fulfilled);
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .fulfillment,
      "unconfirmed",
    );
    await assert.rejects(
      f.ops.manualConfirm(
        {
          eventId: r.id,
          confirm: true,
          order: {
            ...fulfilled,
            paymentStatus: "paid",
            fulfillmentStatus: "pending",
          },
          evidenceRef: "Delivery pending",
        },
        admin,
      ),
      /completed fulfilment/,
    );
    assert.equal(
      f.accounts.data.orders[f.accounts.purchaseKey("s1", "order1", "site1")]
        .fulfillment,
      "unconfirmed",
    );
  } finally {
    f.close();
  }
});

test("known-order connection test records only read access and is invalidated by a source configuration change", async () => {
  const f = await fixture();
  try {
    f.setPayload({
      schemaVersion: "agentibe-order-confirmation-v1",
      order: { orderId: "known-order" },
    });
    await assert.rejects(
      f.ops.checkSource(
        { integrationId: f.setup.id, orderId: "known-order" },
        admin,
      ),
      /Confirm/,
    );
    assert.equal(
      (
        await f.ops.checkSource(
          { integrationId: f.setup.id, orderId: "known-order", confirm: true },
          admin,
        )
      ).status,
      "reachable",
    );
    assert.equal(
      f.ops.snapshot(admin).integrations[0].orderSource.test.status,
      "reachable",
    );
    assert.equal(f.accounts.data.ledger.length, 0);
    f.ops.configureSource(
      {
        integrationId: f.setup.id,
        endpoint: "https://supplier.example.com/orders",
        token: "new-dedicated-order-readonly-token-fixture",
        confirm: true,
        evidenceRef: "Source replacement reviewed",
      },
      admin,
    );
    assert.equal(f.ops.snapshot(admin).integrations[0].orderSource.test, null);
  } finally {
    f.close();
  }
});

test("sale report ingress rejects unnecessary customer information before storing the encrypted report", async () => {
  const f = await fixture();
  try {
    await assert.rejects(
      f.receive({ ...f.event, buyerEmail: "private@buyer.example" }),
      /exclude customer and card details/,
    );
    assert.equal(
      f.runtime.db.prepare("SELECT COUNT(*) AS n FROM merchant_events").get().n,
      0,
    );
  } finally {
    f.close();
  }
});
