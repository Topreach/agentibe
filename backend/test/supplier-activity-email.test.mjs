import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { SupplierAuth } from "../src/supplier-auth.mjs";
import { SupplierDashboard } from "../src/supplier-dashboard.mjs";
import { AdminConfiguration } from "../src/admin-configuration.mjs";
import { AdminEmail } from "../src/admin-email.mjs";
import { SupplierActivityEmail } from "../src/supplier-activity-email.mjs";
async function fixture() {
  const admin = { id: "admin", role: "admin" },
    suppliers = new SupplierAuth({ file: ":memory:" }),
    dashboard = new SupplierDashboard({ file: ":memory:" }),
    db = new DatabaseSync(":memory:"),
    sent = [],
    configuration = new AdminConfiguration({
      file: ":memory:",
      resolve: async () => [{ address: "8.8.8.8", family: 4 }],
      transportFactory: () => ({
        verify: async () => true,
        sendMail: async (m) => {
          sent.push(m);
          return { accepted: [m.to], messageId: m.messageId };
        },
        close() {},
      }),
    });
  suppliers.db
    .prepare("INSERT INTO supplier_users VALUES(?,?,?,?,?,?)")
    .run("s1", "owner@business.example", "salt", "hash", "draft", Date.now());
  suppliers.db
    .prepare("INSERT INTO supplier_email_verifications VALUES(?,?,?)")
    .run("s1", "owner@business.example", Date.now());
  configuration.saveGeneral(
    {
      expectedRevision: 0,
      brandName: "Agentibe",
      supportEmail: "support@agentibe.example",
      publicUrl: "https://agentibe.example",
      defaultLanguage: "en",
      timeZone: "UTC",
    },
    admin,
  );
  configuration.saveSmtp(
    {
      expectedRevision: 0,
      host: "smtp.example.com",
      port: 587,
      username: "fixture",
      password: "fixture-only-secret",
      fromName: "Agentibe",
      fromEmail: "support@agentibe.example",
      replyTo: "",
    },
    admin,
  );
  await configuration.verifySmtp(admin);
  configuration.saveMail(
    {
      expectedRevision: 0,
      outboundEnabled: true,
      inboundEnabled: false,
      receivingEmail: "",
      webhookSecret: "",
    },
    admin,
  );
  const accounts = {
      data: {
        accounts: {
          s1: { status: "active", profile: { businessName: "Business" } },
        },
      },
      admin: (a) => {
        if (a?.role !== "admin") throw Error("Admin required");
      },
    },
    ops = { db, accounts, suppliers, dashboard, configuration, audit() {} };
  ops.email = new AdminEmail({ ops, configuration });
  const service = new SupplierActivityEmail({ ops });
  dashboard.put("s1", "settings", { id: "prefs", inApp: true, email: true });
  return {
    db,
    suppliers,
    dashboard,
    configuration,
    service,
    ops,
    sent,
    close() {
      db.close();
      dashboard.close();
      suppliers.close();
      configuration.close();
    },
  };
}
test("verified opted-in supplier gets one generic email per new activity without disclosing buyer text", async () => {
  const f = await fixture();
  try {
    f.dashboard.notice(
      "s1",
      "New buyer enquiry",
      "Secret buyer details",
      "notice1",
    );
    assert.equal((await f.service.processBatch()).queued, 1);
    assert.equal((await f.service.processBatch()).queued, 0);
    await f.ops.email.processBatch();
    assert.equal(f.sent.length, 1);
    assert.ok(!f.sent[0].text.includes("Secret buyer details"));
    assert.ok(
      f.sent[0].text.includes("https://agentibe.example/supplier/dashboard"),
    );
    assert.equal(f.sent[0].to, "owner@business.example");
  } finally {
    f.close();
  }
});
test("supplier activity email honours later opt-out and rejects unverified recipients", async () => {
  const f = await fixture();
  try {
    f.dashboard.notice("s1", "New buyer enquiry", "Private", "notice1");
    await f.service.processBatch();
    f.dashboard.put("s1", "settings", {
      id: "prefs",
      inApp: true,
      email: false,
    });
    await f.ops.email.processBatch();
    assert.equal(f.sent.length, 0);
    assert.equal(
      f.db.prepare("SELECT status FROM admin_email").get().status,
      "cancelled",
    );
    f.dashboard.put("s1", "settings", {
      id: "prefs",
      inApp: true,
      email: true,
    });
    f.suppliers.db.prepare("DELETE FROM supplier_email_verifications").run();
    f.dashboard.notice("s1", "New buyer enquiry", "Private", "notice2");
    assert.equal((await f.service.processBatch()).queued, 0);
    assert.equal(f.sent.length, 0);
  } finally {
    f.close();
  }
});
