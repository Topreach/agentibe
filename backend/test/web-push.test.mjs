import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, createECDH } from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import { SupplierDashboard } from "../src/supplier-dashboard.mjs";
import {
  RoleWebPush,
  validPushSubscription,
} from "../src/web-push-service.mjs";
function fixture() {
  let active = true,
    now = Date.now();
  const vapid = generateVAPIDKeys(),
    dashboard = new SupplierDashboard({ file: ":memory:" }),
    sent = [],
    env = {
      AGENTIBE_PUSH_ENABLED: "true",
      AGENTIBE_VAPID_SUBJECT: "mailto:notifications@agentibe.example",
      AGENTIBE_VAPID_PUBLIC_KEY: vapid.publicKey,
      AGENTIBE_VAPID_PRIVATE_KEY: vapid.privateKey,
    },
    service = new RoleWebPush({
      dashboard,
      env,
      clock: () => now,
      sessionActive: () => active,
      send: async (...args) => {
        sent.push(args);
      },
    }),
    ec = createECDH("prime256v1");
  ec.generateKeys();
  const subscription = {
    endpoint: "https://fcm.googleapis.com/fcm/send/fixture-private-endpoint",
    keys: {
      p256dh: ec.getPublicKey().toString("base64url"),
      auth: randomBytes(16).toString("base64url"),
    },
  };
  return {
    dashboard,
    service,
    env,
    subscription,
    sent,
    revoke: () => (active = false),
    advance: (n) => (now += n),
    close: () => dashboard.close(),
  };
}
test("push subscription ownership and encrypted endpoint; generic notifications do not disclose buyer data", async () => {
  const f = fixture();
  try {
    assert.equal(f.service.configured, true);
    assert.throws(
      () =>
        f.service.subscribe("supplier", "s1", "session", {
          subscription: f.subscription,
        }),
      /Confirm/,
    );
    f.service.subscribe("supplier", "s1", "session", {
      confirm: true,
      subscription: f.subscription,
    });
    assert.ok(
      !JSON.stringify(
        f.dashboard.db.prepare("SELECT * FROM role_push_subscriptions").all(),
      ).includes(f.subscription.endpoint),
    );
    assert.throws(
      () =>
        f.service.subscribe("buyer", "b1", "other", {
          confirm: true,
          subscription: f.subscription,
        }),
      /previous account/,
    );
    assert.throws(
      () => f.service.unsubscribe("buyer", "b1", f.subscription.endpoint),
      /another account/,
    );
    f.service.record("s1", "notification", {
      id: "n1",
      title: "Private person",
      detail: "Secret buyer request",
    });
    f.service.record("s1", "notification", { id: "n1" });
    assert.equal((await f.service.processBatch()).processed, 1);
    assert.equal(f.sent.length, 1);
    assert.ok(!f.sent[0][1].includes("Secret"));
    assert.equal(JSON.parse(f.sent[0][1]).role, "supplier");
    await f.service.processBatch();
    assert.equal(f.sent.length, 1);
  } finally {
    f.close();
  }
});
test("buyer receives only supplier replies/quotations and session revocation prevents delivery", async () => {
  const f = fixture();
  try {
    f.service.subscribe("buyer", "b1", "session", {
      confirm: true,
      subscription: f.subscription,
    });
    f.service.record("s1", "enquiry", {
      id: "e1",
      buyerAccountId: "b1",
      messages: [{ role: "buyer", message: "secret" }],
    });
    assert.equal((await f.service.processBatch()).processed, 0);
    f.service.record("s1", "enquiry", {
      id: "e1",
      buyerAccountId: "b1",
      messages: [{ role: "supplier", message: "private reply" }],
    });
    assert.equal((await f.service.processBatch()).processed, 1);
    f.service.record("s1", "quotation", {
      id: "q1",
      buyerAccountId: "b1",
      status: "sent",
    });
    f.revoke();
    assert.equal((await f.service.processBatch()).processed, 0);
    assert.equal(f.service.status("buyer", "b1").devices, 0);
  } finally {
    f.close();
  }
});
test("push endpoint validation blocks SSRF and malformed encryption keys", () => {
  const f = fixture();
  try {
    for (const endpoint of [
      "http://fcm.googleapis.com/send",
      "https://127.0.0.1/test",
      "https://fcm.googleapis.com.attacker.com/test",
      "https://user:pass@fcm.googleapis.com/test",
      "https://fcm.googleapis.com:444/test",
    ])
      assert.throws(
        () => validPushSubscription({ ...f.subscription, endpoint }),
        /Unsupported/,
      );
    assert.throws(
      () =>
        validPushSubscription({
          ...f.subscription,
          keys: { auth: "bad", p256dh: "bad" },
        }),
      /encryption/,
    );
  } finally {
    f.close();
  }
});
test("expired push devices are removed, transient provider errors retry boundedly, uncertain outcomes do not resend", async () => {
  const f = fixture();
  try {
    f.service.subscribe("supplier", "s1", "session", {
      confirm: true,
      subscription: f.subscription,
    });
    f.service.enqueue("supplier", "s1", "one");
    f.service.send = async () => {
      throw Object.assign(Error("Gone"), { statusCode: 410 });
    };
    await f.service.processBatch();
    assert.equal(f.service.status("supplier", "s1").devices, 0);
    f.service.subscribe("supplier", "s1", "session", {
      confirm: true,
      subscription: f.subscription,
    });
    f.service.enqueue("supplier", "s1", "two");
    let calls = 0;
    f.service.send = async () => {
      calls++;
      throw Object.assign(Error("Busy"), { statusCode: 503 });
    };
    await f.service.processBatch();
    f.advance(60001);
    await f.service.processBatch();
    f.advance(60001);
    await f.service.processBatch();
    f.advance(60001);
    await f.service.processBatch();
    assert.equal(calls, 3);
    assert.equal(
      f.dashboard.db
        .prepare("SELECT status FROM role_push_outbox WHERE status='uncertain'")
        .get().status,
      "uncertain",
    );
  } finally {
    f.close();
  }
});
test("disabled push never calls providers; queued events expire rather than send stale activity", async () => {
  const f = fixture();
  try {
    f.service.enabled = false;
    assert.throws(
      () =>
        f.service.subscribe("buyer", "b1", "session", {
          confirm: true,
          subscription: f.subscription,
        }),
      /not configured/,
    );
    assert.equal((await f.service.processBatch()).processed, 0);
    f.service.enabled = true;
    f.service.subscribe("buyer", "b1", "session", {
      confirm: true,
      subscription: f.subscription,
    });
    f.service.enqueue("buyer", "b1", "event");
    f.advance(3600001);
    assert.equal((await f.service.processBatch()).processed, 0);
    assert.equal(f.sent.length, 0);
  } finally {
    f.close();
  }
});
