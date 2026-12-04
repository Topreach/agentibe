import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import Stripe from "stripe";
import {
  StripeCommissionProvider,
  configuredStripeProvider,
  stripeMinorUnits,
  ledgerMinorUnits,
} from "../src/stripe-commission-provider.mjs";
import { stripeBillingWebhook } from "../src/stripe-billing-webhook.mjs";
function fixture() {
  const db = new DatabaseSync(":memory:"),
    calls = [],
    invoice = {
      id: "in_1",
      livemode: false,
      status: "draft",
      customer: "cus_1",
      currency: "usd",
      total: 0,
      amount_due: 0,
      amount_paid: 0,
      starting_balance: 0,
      auto_advance: false,
    },
    charge = {
      id: "ch_1",
      livemode: false,
      customer: "cus_1",
      amount: 500,
      currency: "usd",
      status: "succeeded",
      refunded: false,
      amount_refunded: 0,
      disputed: false,
    },
    intent = {
      id: "pi_1",
      livemode: false,
      customer: "cus_1",
      currency: "usd",
      status: "succeeded",
      amount_received: 500,
      latest_charge: charge,
    },
    payment = {
      id: "inpay_1",
      livemode: false,
      invoice: "in_1",
      currency: "usd",
      amount_paid: 500,
      status: "paid",
      payment: { type: "payment_intent", payment_intent: "pi_1" },
    },
    metadata = { supplierId: "s1", setupId: "set_1" },
    setup = {
      id: "cs_1",
      livemode: false,
      mode: "setup",
      status: "complete",
      customer: "cus_1",
      metadata,
      setup_intent: {
        id: "seti_1",
        livemode: false,
        status: "succeeded",
        usage: "off_session",
        customer: "cus_1",
        payment_method: "pm_1",
        metadata,
      },
    },
    client = {
      customers: { create: async () => ({ id: "cus_1", livemode: false }) },
      checkout: {
        sessions: {
          create: async (p) => {
            calls.push(["setup", p]);
            return {
              id: "cs_1",
              livemode: false,
              url: "https://checkout.stripe.com/test",
            };
          },
          retrieve: async () => setup,
        },
      },
      paymentMethods: {
        retrieve: async () => ({
          id: "pm_1",
          livemode: false,
          type: "card",
          customer: "cus_1",
        }),
      },
      invoices: {
        create: async (p) => {
          calls.push(["create", p]);
          invoice.metadata = p.metadata;
          return invoice;
        },
        finalizeInvoice: async () => {
          invoice.status = "open";
          return invoice;
        },
        pay: async () => {
          calls.push(["pay"]);
          invoice.status = "paid";
          invoice.amount_paid = invoice.total;
          return invoice;
        },
        retrieve: async () => invoice,
        search: async () => ({ data: [invoice] }),
      },
      invoiceItems: {
        create: async (p) => {
          calls.push(["item", p]);
          invoice.total = p.amount;
          invoice.amount_due = p.amount;
          return { id: "ii_1" };
        },
      },
      invoicePayments: {
        list: async () => ({ data: [payment], has_more: false }),
      },
      paymentIntents: { retrieve: async () => intent },
      charges: { retrieve: async () => charge },
    };
  const provider = new StripeCommissionProvider({
      db,
      mode: "test",
      publicOrigin: "https://agentibe.example.com",
      client,
    }),
    req = {
      idempotencyKey: "agentibe-bill-statement1",
      customerId: "cus_1",
      paymentMethodId: "pm_1",
      amountMinor: 500,
      currency: "USD",
      metadata: { supplierId: "s1", statementId: "statement1" },
      collection: "automatic",
    };
  return {
    db,
    calls,
    invoice,
    intent,
    charge,
    payment,
    setup,
    client,
    provider,
    req,
    close: () => db.close(),
  };
}
test("Stripe hosted setup is setup-only and validates customer, purpose, ownership and API mode", async () => {
  const f = fixture();
  try {
    await f.provider.createSetup({
      idempotencyKey: "setup1",
      metadata: { supplierId: "s1", setupId: "set_1" },
    });
    assert.equal(f.calls[0][1].mode, "setup");
    assert.equal(f.calls[0][1].setup_intent_data.usage, "off_session");
    assert.equal((await f.provider.retrieveSetup("cs_1")).supplierId, "s1");
    f.setup.setup_intent.customer = "other";
    await assert.rejects(f.provider.retrieveSetup("cs_1"), /not confirmed/);
  } finally {
    f.close();
  }
});
test("Stripe commission invoice excludes pending items, disables automatic advancement and prevents duplicates", async () => {
  const f = fixture();
  try {
    assert.equal((await f.provider.createInvoice(f.req)).id, "in_1");
    assert.equal(f.calls[0][1].pending_invoice_items_behavior, "exclude");
    assert.equal(f.calls[0][1].auto_advance, false);
    assert.equal(f.calls[1][1].invoice, "in_1");
    assert.equal(
      (await f.provider.retrieveInvoice("in_1")).transactionId,
      "inpay_1",
    );
    await f.provider.createInvoice(f.req);
    assert.equal(f.calls.filter((x) => x[0] === "pay").length, 1);
    await assert.rejects(
      f.provider.createInvoice({ ...f.req, amountMinor: 501 }),
      /conflicts/,
    );
    f.charge.amount_refunded = 1;
    await assert.rejects(
      f.provider.retrieveInvoice("in_1"),
      /refunded or disputed/,
    );
  } finally {
    f.close();
  }
});
test("Stripe balance mismatch and abort stop before payment; unknown submissions do not recreate invoices", async () => {
  const f = fixture();
  try {
    f.invoice.starting_balance = -10;
    await assert.rejects(f.provider.createInvoice(f.req), /differs/);
    assert.equal(f.calls.filter((c) => c[0] === "pay").length, 0);
    await f.provider.createInvoice(f.req);
    assert.equal(f.calls.filter((c) => c[0] === "create").length, 1);
  } finally {
    f.close();
  }
  const g = fixture();
  try {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      g.provider.createInvoice(g.req, { signal: controller.signal }),
      /abort/i,
    );
    assert.equal(g.calls.length, 0);
    await assert.rejects(
      g.provider.createInvoice(g.req),
      /requires reconciliation/,
    );
  } finally {
    g.close();
  }
});
test("Stripe paid invoice requires exact provider payment evidence, not an invoice status alone", async () => {
  const f = fixture();
  try {
    await f.provider.createInvoice(f.req);
    f.payment.amount_paid = 499;
    await assert.rejects(f.provider.retrieveInvoice("in_1"), /differs/);
    f.payment.amount_paid = 500;
    f.intent.customer = "other";
    await assert.rejects(f.provider.retrieveInvoice("in_1"), /incomplete/);
  } finally {
    f.close();
  }
});
test("Stripe configuration remains absent by default and rejects unauthorised live keys", () => {
  const db = new DatabaseSync(":memory:");
  try {
    assert.deepEqual(configuredStripeProvider({ db, env: {} }), {});
    assert.throws(
      () =>
        configuredStripeProvider({
          db,
          env: {
            AGENTIBE_COMMISSION_PROVIDER: "stripe",
            AGENTIBE_STRIPE_MODE: "live",
            AGENTIBE_STRIPE_SECRET_KEY: "sk_live_fixture",
            AGENTIBE_PUBLIC_ORIGIN: "https://agentibe.example.com",
          },
        }),
      /not authorised/,
    );
    assert.throws(
      () =>
        new StripeCommissionProvider({
          db,
          key: "sk_live_fixture",
          mode: "test",
          publicOrigin: "https://agentibe.example.com",
        }),
      /does not match/,
    );
  } finally {
    db.close();
  }
});
test("Stripe billing webhooks require signed raw bytes, a recent timestamp and correct mode", async () => {
  const f = fixture();
  try {
    const secret = "whsec_fixture",
      raw = JSON.stringify({
        id: "evt_1",
        object: "event",
        livemode: false,
        type: "invoice.paid",
        data: { object: { id: "in_1" } },
      }),
      signature = Stripe.webhooks.generateTestHeaderString({
        payload: raw,
        secret,
      }),
      ops = {
        db: f.db,
        collection: { providers: { stripe_test: f.provider } },
      };
    f.db.exec(
      "CREATE TABLE commission_bills(id TEXT,supplier_id TEXT,status TEXT,data TEXT)",
    );
    assert.equal(
      (await stripeBillingWebhook(ops, Buffer.from(raw), signature, { secret }))
        .received,
      true,
    );
    assert.equal(
      (await stripeBillingWebhook(ops, Buffer.from(raw), signature, { secret }))
        .duplicate,
      true,
    );
    await assert.rejects(
      stripeBillingWebhook(ops, Buffer.from(raw + " "), signature, { secret }),
      /signature/,
    );
    const stale = Stripe.webhooks.generateTestHeaderString({
      payload: raw,
      secret,
      timestamp: Math.floor(Date.now() / 1000) - 1000,
    });
    await assert.rejects(
      stripeBillingWebhook(ops, Buffer.from(raw), stale, { secret }),
      /signature/,
    );
  } finally {
    f.close();
  }
});

test("provider-confirmed partial commission refunds apply only the new cumulative amount and duplicates do not reverse twice", async () => {
  const f = fixture();
  try {
    await f.provider.createInvoice(f.req);
    f.db.exec(
      "CREATE TABLE commission_bills(id TEXT PRIMARY KEY,supplier_id TEXT,status TEXT,data TEXT)",
    );
    f.charge.payment_intent = "pi_1";
    const bill = {
      provider: "stripe_test",
      providerInvoiceId: "in_1",
      customerId: "cus_1",
      currency: "USD",
      amountMinor: 500,
      lines: [
        { orderKey: "s1:o1", orderId: "o1", amountMinor: 300 },
        { orderKey: "s1:o2", orderId: "o2", amountMinor: 200 },
      ],
    };
    f.db
      .prepare("INSERT INTO commission_bills VALUES(?,?,?,?)")
      .run("statement1", "s1", "paid", JSON.stringify(bill));
    const payments = [
        {
          accountId: "s1",
          statementId: "statement1",
          type: "collection",
          amountMinor: 300,
          orderKey: "s1:o1",
        },
        {
          accountId: "s1",
          statementId: "statement1",
          type: "collection",
          amountMinor: 200,
          orderKey: "s1:o2",
        },
      ],
      accounts = {
        data: { commissionPayments: payments },
        recordCommissionPayment: async (id, orderId, event) => {
          payments.push({
            accountId: id,
            orderKey: id + ":" + orderId,
            ...event,
            amountMinor: -event.amountMinor,
          });
        },
      },
      ops = {
        db: f.db,
        accounts,
        collection: {
          providers: { stripe_test: f.provider },
          write: (row, status, d) =>
            f.db
              .prepare("UPDATE commission_bills SET status=?,data=? WHERE id=?")
              .run(status, JSON.stringify(d), row.id),
          guard: async () => {},
        },
      };
    const secret = "whsec_refund_fixture",
      deliver = async (id, amount) => {
        f.charge.amount_refunded = amount;
        const raw = JSON.stringify({
            id,
            livemode: false,
            type: "charge.refunded",
            data: { object: { id: "ch_1" } },
          }),
          signature = Stripe.webhooks.generateTestHeaderString({
            payload: raw,
            secret,
          });
        return stripeBillingWebhook(ops, Buffer.from(raw), signature, {
          secret,
        });
      };
    await deliver("evt_refund_1", 100);
    assert.equal(
      payments
        .filter((p) => p.type === "reversal")
        .reduce((n, p) => n - p.amountMinor, 0),
      100,
    );
    await deliver("evt_refund_1", 100);
    assert.equal(payments.length, 3);
    await deliver("evt_refund_2", 400);
    assert.equal(
      payments
        .filter((p) => p.type === "reversal")
        .reduce((n, p) => n - p.amountMinor, 0),
      400,
    );
    await deliver("evt_old_event", 100);
    assert.equal(
      payments
        .filter((p) => p.type === "reversal")
        .reduce((n, p) => n - p.amountMinor, 0),
      400,
    );
    assert.equal(
      f.db.prepare("SELECT status FROM commission_bills").get().status,
      "reconciliation_required",
    );
  } finally {
    f.close();
  }
});

test("Stripe special-case ISK and UGX units convert exactly without changing the ledger currency basis", () => {
  assert.equal(stripeMinorUnits(5, "ISK"), 500);
  assert.equal(stripeMinorUnits(5, "UGX"), 500);
  assert.equal(ledgerMinorUnits(500, "ISK"), 5);
  assert.equal(ledgerMinorUnits(500, "UGX"), 5);
  assert.equal(stripeMinorUnits(500, "USD"), 500);
  assert.equal(stripeMinorUnits(500, "JPY"), 500);
  assert.throws(() => ledgerMinorUnits(501, "UGX"), /unsupported fraction/);
  assert.throws(
    () => stripeMinorUnits(Number.MAX_SAFE_INTEGER, "ISK"),
    /exceeds/,
  );
});
