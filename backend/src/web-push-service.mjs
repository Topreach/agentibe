import * as webpush from "web-push";
import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
const hash = (s) => createHash("sha256").update(s).digest("hex"),
  fail = (s, status = 400) => Object.assign(Error(s), { status });
export function validPushSubscription(value) {
  if (!value || JSON.stringify(value).length > 4096)
    throw fail("Invalid push subscription");
  const url = new URL(value.endpoint);
  const host = url.hostname;
  const trusted =
    [
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
      "web.push.apple.com",
    ].includes(host) ||
    host.endsWith(".push.services.mozilla.com") ||
    host.endsWith(".push.apple.com");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    url.hash ||
    !trusted
  )
    throw fail("Unsupported push service endpoint");
  if (
    !/^[A-Za-z0-9_-]{87}$/.test(value.keys?.p256dh || "") ||
    Buffer.from(value.keys.p256dh, "base64url").length !== 65 ||
    Buffer.from(value.keys.p256dh, "base64url")[0] !== 4 ||
    !/^[A-Za-z0-9_-]{22}$/.test(value.keys?.auth || "") ||
    Buffer.from(value.keys.auth, "base64url").length !== 16
  )
    throw fail("Invalid push encryption keys");
  return {
    endpoint: url.href,
    keys: { p256dh: value.keys.p256dh, auth: value.keys.auth },
  };
}
export class RoleWebPush {
  constructor({
    dashboard,
    sessionActive,
    env = process.env,
    clock = () => Date.now(),
    send = webpush.sendNotification.bind(webpush),
  } = {}) {
    Object.assign(this, {
      dashboard,
      db: dashboard.db,
      sessionActive,
      clock,
      send,
    });
    this.key = dashboard.key;
    this.running = false;
    this.subject = env.AGENTIBE_VAPID_SUBJECT;
    this.publicKey = env.AGENTIBE_VAPID_PUBLIC_KEY;
    this.privateKey = env.AGENTIBE_VAPID_PRIVATE_KEY;
    this.enabled = env.AGENTIBE_PUSH_ENABLED === "true";
    this.configured =
      !!this.publicKey &&
      !!this.privateKey &&
      /^(mailto:|https:\/\/)/.test(this.subject || "");
    if (this.configured) {
      try {
        webpush.getVapidHeaders(
          "https://fcm.googleapis.com",
          this.subject,
          this.publicKey,
          this.privateKey,
          "aes128gcm",
        );
      } catch {
        this.configured = false;
      }
    }
    this.db.exec(
      `CREATE TABLE IF NOT EXISTS role_push_subscriptions(id TEXT PRIMARY KEY,role TEXT NOT NULL,user_id TEXT NOT NULL,session_hash TEXT NOT NULL,iv TEXT NOT NULL,tag TEXT NOT NULL,cipher TEXT NOT NULL,at INTEGER NOT NULL);CREATE INDEX IF NOT EXISTS role_push_owner ON role_push_subscriptions(role,user_id);CREATE TABLE IF NOT EXISTS role_push_outbox(id TEXT PRIMARY KEY,subscription_id TEXT NOT NULL,role TEXT NOT NULL,status TEXT NOT NULL,at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0);CREATE INDEX IF NOT EXISTS role_push_due ON role_push_outbox(status,next_attempt);`,
    );
    this.db
      .prepare(
        "UPDATE role_push_outbox SET status='uncertain' WHERE status='sending'",
      )
      .run();
  }
  seal(id, data) {
    const iv = randomBytes(12),
      c = createCipheriv("aes-256-gcm", this.key, iv);
    c.setAAD(Buffer.from("role-push:" + id));
    const bytes = Buffer.concat([
      c.update(JSON.stringify(data), "utf8"),
      c.final(),
    ]);
    return {
      iv: iv.toString("hex"),
      tag: c.getAuthTag().toString("hex"),
      cipher: bytes.toString("hex"),
    };
  }
  open(row) {
    const d = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(row.iv, "hex"),
    );
    d.setAAD(Buffer.from("role-push:" + row.id));
    d.setAuthTag(Buffer.from(row.tag, "hex"));
    return JSON.parse(
      Buffer.concat([
        d.update(Buffer.from(row.cipher, "hex")),
        d.final(),
      ]).toString("utf8"),
    );
  }
  status(role, userId) {
    return {
      configured: this.configured,
      enabled: this.enabled && this.configured,
      publicKey: this.enabled && this.configured ? this.publicKey : null,
      devices: this.db
        .prepare(
          "SELECT COUNT(*) AS n FROM role_push_subscriptions WHERE role=? AND user_id=?",
        )
        .get(role, userId).n,
    };
  }
  subscribe(role, userId, sessionHash, input) {
    if (
      !["buyer", "supplier"].includes(role) ||
      !userId ||
      !this.sessionActive(role, userId, sessionHash)
    )
      throw fail("Sign in again before enabling alerts", 401);
    if (!this.enabled || !this.configured)
      throw fail("Push notifications are not configured", 503);
    if (input.confirm !== true)
      throw fail("Confirm enabling device notifications");
    const subscription = validPushSubscription(input.subscription),
      id = hash(subscription.endpoint),
      old = this.db
        .prepare("SELECT role,user_id FROM role_push_subscriptions WHERE id=?")
        .get(id);
    if (old && (old.role !== role || old.user_id !== userId))
      throw fail(
        "Disable alerts for the previous account on this browser first",
        409,
      );
    if (!old && this.status(role, userId).devices >= 10)
      throw fail("Remove a notification device before adding another");
    const sealed = this.seal(id, subscription);
    this.db
      .prepare(
        "INSERT INTO role_push_subscriptions VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET session_hash=excluded.session_hash,iv=excluded.iv,tag=excluded.tag,cipher=excluded.cipher,at=excluded.at",
      )
      .run(
        id,
        role,
        userId,
        sessionHash,
        sealed.iv,
        sealed.tag,
        sealed.cipher,
        this.clock(),
      );
    return { enabled: true };
  }
  deviceStatus(role, userId, sessionHash, endpoint) {
    if (typeof endpoint !== "string" || endpoint.length > 2048)
      throw fail("Invalid notification device");
    const row = this.db
      .prepare(
        "SELECT role,user_id,session_hash FROM role_push_subscriptions WHERE id=?",
      )
      .get(hash(endpoint));
    return {
      enabled:
        !!row &&
        row.role === role &&
        row.user_id === userId &&
        row.session_hash === sessionHash,
    };
  }
  unsubscribe(role, userId, endpoint) {
    if (typeof endpoint !== "string" || endpoint.length > 2048)
      throw fail("Invalid notification device");
    const id = hash(endpoint),
      row = this.db
        .prepare("SELECT role,user_id FROM role_push_subscriptions WHERE id=?")
        .get(id);
    if (row && (row.role !== role || row.user_id !== userId))
      throw fail("Notification device belongs to another account", 403);
    this.db
      .prepare(
        "DELETE FROM role_push_subscriptions WHERE id=? AND role=? AND user_id=?",
      )
      .run(id, role, userId);
    this.db
      .prepare("DELETE FROM role_push_outbox WHERE subscription_id=?")
      .run(id);
    return { disabled: true };
  }
  enqueue(role, userId, eventId) {
    if (!this.enabled || !this.configured) return;
    const rows = this.db
      .prepare(
        "SELECT id FROM role_push_subscriptions WHERE role=? AND user_id=?",
      )
      .all(role, userId);
    for (const row of rows) {
      if (
        this.db
          .prepare(
            "SELECT COUNT(*) AS n FROM role_push_outbox WHERE subscription_id=? AND status IN ('queued','retry')",
          )
          .get(row.id).n >= 50
      )
        continue;
      this.db
        .prepare(
          "INSERT OR IGNORE INTO role_push_outbox(id,subscription_id,role,status,at) VALUES(?,?,?,'queued',?)",
        )
        .run(hash(row.id + ":" + eventId), row.id, role, this.clock());
    }
  }
  record(accountId, kind, value) {
    if(kind==='buyer_order_update'&&value.buyerAccountId)this.enqueue('buyer',value.buyerAccountId,'order:'+value.id);
    if (kind === "notification")
      this.enqueue("supplier", accountId, "notification:" + value.id);
    if (
      kind === "enquiry" &&
      value.buyerAccountId &&
      value.messages?.at(-1)?.role === "supplier"
    )
      this.enqueue(
        "buyer",
        value.buyerAccountId,
        "reply:" + value.id + ":" + value.messages.length,
      );
    if (
      kind === "quotation" &&
      value.buyerAccountId &&
      ["sent", "withdrawn"].includes(value.status)
    )
      this.enqueue(
        "buyer",
        value.buyerAccountId,
        "quotation:" + value.id + ":" + value.status,
      );
  }
  async processBatch() {
    if (this.running || !this.enabled || !this.configured)
      return { processed: 0 };
    this.running = true;
    let processed = 0;
    try {
      const now = this.clock();
      this.db
        .prepare("DELETE FROM role_push_outbox WHERE at<?")
        .run(now - 7 * 86400000);
      this.db
        .prepare(
          "UPDATE role_push_outbox SET status='expired' WHERE at<? AND status IN ('queued','retry')",
        )
        .run(now - 3600000);
      const rows = this.db
        .prepare(
          "SELECT * FROM role_push_outbox WHERE status IN ('queued','retry') AND next_attempt<=? ORDER BY at LIMIT 10",
        )
        .all(now);
      for (const item of rows) {
        const device = this.db
          .prepare("SELECT * FROM role_push_subscriptions WHERE id=?")
          .get(item.subscription_id);
        if (
          !device ||
          !this.sessionActive(device.role, device.user_id, device.session_hash)
        ) {
          this.db
            .prepare("UPDATE role_push_outbox SET status='revoked' WHERE id=?")
            .run(item.id);
          if (device)
            this.db
              .prepare("DELETE FROM role_push_subscriptions WHERE id=?")
              .run(device.id);
          continue;
        }
        const claimed = this.db
          .prepare(
            "UPDATE role_push_outbox SET status='sending',attempts=attempts+1 WHERE id=? AND status IN ('queued','retry')",
          )
          .run(item.id);
        if (!claimed.changes) continue;
        try {
          const subscription = validPushSubscription(this.open(device)),
            payload = JSON.stringify({
              title:
                "Agentibe " +
                (device.role === "supplier" ? "Seller Bot" : "Buyer Bot"),
              body: "You have new activity. Open Agentibe to view it securely.",
              tag: "agentibe-" + device.role,
              url:
                device.role === "supplier"
                  ? "/supplier/dashboard?tab=enquiries"
                  : "/buy?inbox=1",
              role: device.role,
            });
          await this.send(subscription, payload, {
            TTL: 3600,
            urgency: "normal",
            timeout: 10000,
            vapidDetails: {
              subject: this.subject,
              publicKey: this.publicKey,
              privateKey: this.privateKey,
            },
          });
          this.db
            .prepare("UPDATE role_push_outbox SET status='sent' WHERE id=?")
            .run(item.id);
          processed++;
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) {
            this.db
              .prepare("DELETE FROM role_push_subscriptions WHERE id=?")
              .run(device.id);
            this.db
              .prepare(
                "UPDATE role_push_outbox SET status='revoked' WHERE subscription_id=?",
              )
              .run(device.id);
          } else {
            const retry =
              [429, 500, 502, 503, 504].includes(error.statusCode) &&
              item.attempts < 2;
            this.db
              .prepare(
                "UPDATE role_push_outbox SET status=?,next_attempt=? WHERE id=?",
              )
              .run(retry ? "retry" : "uncertain", now + 60000, item.id);
          }
        }
      }
      return { processed };
    } finally {
      this.running = false;
    }
  }
}
