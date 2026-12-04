import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { SupplierAuth } from "../src/supplier-auth.mjs";
import { SupplierPasswordRecovery } from "../src/supplier-password-recovery.mjs";
import { SupplierEmailVerification } from "../src/supplier-email-verification.mjs";
function fixture() {
  let now = 1000000;
  const auth = new SupplierAuth({ file: ":memory:", clock: () => now });
  for (const id of ["s1", "s2"])
    auth.db
      .prepare("INSERT INTO supplier_users VALUES(?,?,?,?,?,?)")
      .run(
        id,
        id + "@supplier.example.com",
        "salt",
        "hash",
        "draft-" + id,
        now,
      );
  const mail = [],
    configuration = {
      key: randomBytes(32),
      mailStatus: () => ({ outboundEnabled: true }),
      read: (group) => ({
        data: group === "smtp" ? { verification: { status: "verified" } } : {},
      }),
      sendEmail: async (data) => mail.push(data),
    },
    recovery = new SupplierPasswordRecovery({
      auth,
      configuration,
      clock: () => now,
      publicOrigin: () => "https://agentibe.example.com",
    }),
    service = new SupplierEmailVerification({
      auth,
      configuration,
      recovery,
      clock: () => now,
    });
  return {
    auth,
    configuration,
    recovery,
    service,
    mail,
    advance: (ms) => (now += ms),
    token: () =>
      new URL(mail.at(-1).body.match(/https:\/\/\S+/)[0]).hash.split("=")[1],
    close: () => auth.close(),
  };
}
test("verification uses encrypted outbox, single-use expiring token, and correct inbox identity", async () => {
  const f = fixture();
  try {
    assert.equal(f.service.status("s1").verified, false);
    const result = f.service.request("s1");
    assert.ok(!JSON.stringify(result).includes("token"));
    await f.service.processBatch();
    assert.equal(f.mail.length, 1);
    const token = f.token();
    assert.ok(
      !JSON.stringify(
        f.auth.db.prepare("SELECT * FROM supplier_email_tokens").all(),
      ).includes(token),
    );
    assert.equal(f.service.verify({ confirm: true, token }).verified, true);
    assert.equal(f.service.status("s1").verified, true);
    assert.equal(f.service.status("s2").verified, false);
    assert.throws(
      () => f.service.verify({ confirm: true, token }),
      /invalid or expired/,
    );
  } finally {
    f.close();
  }
});
test("verification rejects expiry, missing confirmation and email changes without issuing a session", async () => {
  for (const action of [
    (f) => f.advance(1800001),
    (f) =>
      f.auth.db
        .prepare("UPDATE supplier_users SET email=? WHERE id=?")
        .run("changed@supplier.example.com", "s1"),
  ]) {
    const f = fixture();
    try {
      f.service.request("s1");
      await f.service.processBatch();
      const token = f.token();
      assert.throws(
        () => f.service.verify({ token, confirm: false }),
        /Confirm/,
      );
      action(f);
      assert.throws(
        () => f.service.verify({ token, confirm: true }),
        /invalid or expired/,
      );
      assert.equal(
        f.auth.db.prepare("SELECT COUNT(*) AS n FROM supplier_sessions").get()
          .n,
        0,
      );
    } finally {
      f.close();
    }
  }
});
test("verification and password recovery tokens are purpose-separated, including queued older links", async () => {
  const f = fixture();
  try {
    f.service.request("s1");
    await f.service.processBatch();
    const token = f.token();
    await assert.rejects(
      f.recovery.reset({
        token,
        newPassword: "A secure new password 123",
        confirmPassword: "A secure new password 123",
      }),
      /invalid or has expired/,
    );
    f.service.request("s1");
    f.service.verify({ token, confirm: true });
    await f.service.processBatch();
    assert.equal(f.mail.length, 1);
    f.auth.db
      .prepare("UPDATE supplier_users SET email=? WHERE id=?")
      .run("new@supplier.example.com", "s1");
    assert.equal(f.service.status("s1").verified, false);
  } finally {
    f.close();
  }
});
test("unconfigured SMTP fails clearly; requests are rate limited; uncertain mail is not duplicated", async () => {
  const f = fixture();
  try {
    f.configuration.mailStatus = () => ({ outboundEnabled: false });
    assert.throws(() => f.service.request("s1"), /unavailable/);
    f.configuration.mailStatus = () => ({ outboundEnabled: true });
    f.service.request("s1");
    f.configuration.sendEmail = async () => {
      throw Error("Outcome unknown");
    };
    await f.service.processBatch();
    assert.equal(
      f.auth.db.prepare("SELECT status FROM supplier_email_tokens").get()
        .status,
      "uncertain",
    );
    assert.equal((await f.service.processBatch()).processed, 0);
    f.service.request("s1");
    assert.throws(() => f.service.request("s1"), /Too many/);
  } finally {
    f.close();
  }
});
