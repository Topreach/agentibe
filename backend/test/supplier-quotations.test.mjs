import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { SupplierDashboard } from "../src/supplier-dashboard.mjs";
import {
  sendQuotation,
  withdrawQuotation,
  acceptQuotation,
  buyerQuotations,
} from "../src/supplier-quotations.mjs";
function fixture() {
  let now = Date.parse("2026-12-04T00:00:00Z"),
    fingerprint = "rate1",
    current = true;
  const dashboard = new SupplierDashboard({
      file: ":memory:",
      clock: () => new Date(now).toISOString(),
    }),
    db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE commerce_connections(id TEXT PRIMARY KEY,account_id TEXT,website_id TEXT,enabled INTEGER,config TEXT);CREATE TABLE commerce_referrals(hash TEXT PRIMARY KEY,owner TEXT,account_id TEXT,data TEXT,expires INTEGER)",
  );
  const config = {
    baseUrl: "https://supplier.example.com",
    trackingApproved: true,
    mode: "commercial",
  };
  db.prepare("INSERT INTO commerce_connections VALUES(?,?,?,?,?)").run(
    "conn",
    "s1",
    "site1",
    1,
    JSON.stringify(config),
  );
  const accounts = {
      commissionPolicy: () => ({ agreementAccepted: true }),
      agreementForWebsite: () => ({ rateBps: 500 }),
      agreementFingerprint: () => fingerprint,
    },
    runtime = { db, accounts, current: () => current, clock: () => now },
    actor = { role: "supplier", accountId: "s1", id: "s1" };
  dashboard.put("s1", "enquiry", {
    id: "enq",
    buyerAccountId: "buyer1",
    connectionId: "conn",
    websiteId: "site1",
    offerSnapshot: { id: "p1", price: { currency: "USD", amount: 20 } },
    requestSnapshot: { quantity: 1 },
  });
  dashboard.put("s1", "quotation", {
    id: "q1",
    enquiryId: "enq",
    amountMinor: 2000,
    currency: "USD",
    terms: "One fixed service package",
    validUntil: new Date(now + 3600000).toISOString(),
    status: "draft_not_sent",
  });
  const send = (extra = {}) =>
      sendQuotation(
        dashboard,
        "s1",
        {
          quoteId: "q1",
          confirm: true,
          checkoutUrl: "https://supplier.example.com/quote/one",
          ...extra,
        },
        actor,
        { runtime, accounts },
      ),
    accept = (extra = {}) =>
      acceptQuotation(
        dashboard,
        "buyer1",
        {
          quoteId: "q1",
          confirm: true,
          version: dashboard.rows("s1", "quotation")[0].version,
          ...extra,
        },
        { runtime, owner: "session-owner" },
      );
  return {
    dashboard,
    db,
    runtime,
    accounts,
    actor,
    send,
    accept,
    config,
    advance: (ms) => (now += ms),
    changeRate: () => (fingerprint = "rate2"),
    pause: () => (current = false),
    close() {
      db.close();
      dashboard.close();
    },
  };
}
test("quotation send and explicit buyer acceptance preserve scope, rate and one encrypted referral", () => {
  const f = fixture();
  try {
    const q = f.send();
    assert.equal(q.status, "sent");
    assert.equal(buyerQuotations(f.dashboard, "buyer1").length, 1);
    assert.deepEqual(buyerQuotations(f.dashboard, "other"), []);
    const result = f.accept();
    assert.equal(result.accepted, true);
    const reference = new URL(result.url).searchParams.get("agentibe_ref");
    assert.match(reference, /^[a-f0-9]{64}$/);
    assert.equal(f.accept().url, result.url);
    const rows = f.db.prepare("SELECT * FROM commerce_referrals").all();
    assert.equal(rows.length, 1);
    assert.equal(JSON.parse(rows[0].data).expectedEligibleMinor, 2000);
    assert.equal(JSON.parse(rows[0].data).fingerprint, "rate1");
    assert.ok(
      !JSON.stringify(f.dashboard.rows("s1", "quotation")).includes(reference),
    );
    assert.ok(
      !JSON.stringify(buyerQuotations(f.dashboard, "buyer1")).includes(
        "handoff",
      ),
    );
  } finally {
    f.close();
  }
});
test("quotation rejects missing confirmation, foreign supplier, foreign buyer and outside checkout", () => {
  const f = fixture();
  try {
    assert.throws(() => f.send({ confirm: false }), /Confirm/);
    assert.throws(
      () => f.send({ checkoutUrl: "https://attacker.example.com/pay" }),
      /approved origin/,
    );
    assert.throws(
      () =>
        sendQuotation(
          f.dashboard,
          "s1",
          { quoteId: "q1", confirm: true },
          { ...f.actor, accountId: "other" },
          { runtime: f.runtime, accounts: f.accounts },
        ),
      /denied/,
    );
    f.send();
    assert.throws(() => f.accept({ confirm: false }), /Confirm/);
    assert.throws(
      () =>
        acceptQuotation(
          f.dashboard,
          "other",
          { quoteId: "q1", confirm: true, version: "x" },
          { runtime: f.runtime },
        ),
      /not found/,
    );
    assert.throws(() => f.accept({ version: "old" }), /changed/);
  } finally {
    f.close();
  }
});
test("sent terms cannot be silently changed; withdraw disables buyer acceptance", () => {
  const f = fixture();
  try {
    f.send();
    assert.throws(
      () => f.send({ checkoutUrl: "https://supplier.example.com/different" }),
      /cannot be edited/,
    );
    withdrawQuotation(
      f.dashboard,
      "s1",
      { quoteId: "q1", confirm: true },
      f.actor,
    );
    assert.throws(() => f.accept(), /withdrawn/);
  } finally {
    f.close();
  }
  const g = fixture();
  try {
    g.send();
    const q = g.dashboard.rows("s1", "quotation")[0];
    q.amountMinor = 1;
    g.dashboard.put("s1", "quotation", q);
    assert.throws(() => g.accept(), /changed/);
  } finally {
    g.close();
  }
});
test("expiry, changed agreement and paused supplier block handoff including accepted-link replay", () => {
  for (const action of [
    (f) => f.advance(3600001),
    (f) => f.changeRate(),
    (f) => f.pause(),
  ]) {
    const f = fixture();
    try {
      f.send();
      f.accept();
      action(f);
      assert.throws(
        () => f.accept(),
        /expired|terms changed|no longer available/,
      );
      assert.equal(
        f.db.prepare("SELECT COUNT(*) AS n FROM commerce_referrals").get().n,
        1,
      );
    } finally {
      f.close();
    }
  }
});
test("pilot-only connection cannot send checkout quotations; accepted quotation cannot be withdrawn", () => {
  const f = fixture();
  try {
    f.db
      .prepare("UPDATE commerce_connections SET config=?")
      .run(JSON.stringify({ ...f.config, mode: "pilot_read_only" }));
    assert.throws(() => f.send(), /commercial/);
  } finally {
    f.close();
  }
  const g = fixture();
  try {
    g.send();
    g.accept();
    assert.throws(
      () =>
        withdrawQuotation(
          g.dashboard,
          "s1",
          { quoteId: "q1", confirm: true },
          g.actor,
        ),
      /after acceptance/,
    );
  } finally {
    g.close();
  }
});
