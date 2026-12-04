import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOTP, Secret } from "otpauth";
import { AdminAuth, adminRoles } from "../src/admin-auth.mjs";
import {
  authorizeAdminRequest,
  scopedAdminSnapshot,
} from "../src/admin-permissions.mjs";
const password = "A private fixture password 2026";
function token(secret, now) {
  return new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: "SHA1",
    digits: 6,
    period: 30,
  }).generate({ timestamp: now });
}
async function fixture() {
  let now = 1800000000000;
  const file = join(
      mkdtempSync(join(tmpdir(), "agentibe-admin-sec-")),
      "admin.sqlite",
    ),
    auth = new AdminAuth({ file, requireMfa: true, clock: () => now });
  const user = await auth.create("owner@example.com", password);
  auth.logout(user.token);
  const login = await auth.login(
    { email: "owner@example.com", password },
    "fixture",
  );
  const enrollment = await auth.enrollment(login.challengeToken);
  return {
    auth,
    file,
    login,
    enrollment,
    now: () => now,
    advance: () => (now += 30000),
  };
}
test("production admin has no account session before authenticator proof; secrets encrypted and recovery codes hash-only", async () => {
  const f = await fixture();
  try {
    assert.equal(f.login.next, "enroll");
    assert.equal(f.login.token, undefined);
    assert.match(f.enrollment.qr, /^data:image\/png;base64,/);
    assert.ok(!readFileSync(f.file).includes(Buffer.from(f.enrollment.secret)));
    assert.throws(
      () => f.auth.completeEnrollment(f.login.challengeToken, "bad"),
      /six-digit/,
    );
    const result = f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    assert.equal(result.recoveryCodes.length, 10);
    assert.ok(f.auth.session(result.token));
    assert.equal(f.auth.securitySnapshot(result.token).mfaEnabled, true);
    assert.ok(
      !readFileSync(f.file).includes(
        Buffer.from(result.recoveryCodes[0].replaceAll("-", "")),
      ),
    );
    assert.throws(
      () => f.auth.completeEnrollment(f.login.challengeToken, "123456"),
      /expired/,
    );
    assert.ok(
      !JSON.stringify(f.auth.securitySnapshot(result.token)).includes(
        f.enrollment.secret,
      ),
    );
  } finally {
    f.auth.close();
  }
});
test("authenticator counters reject replay across login challenges; recovery codes are single-use", async () => {
  const f = await fixture();
  try {
    f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    f.advance();
    const first = await f.auth.login(
      { email: "owner@example.com", password },
      "fixture",
    );
    const value = token(f.enrollment.secret, f.now()),
      signed = f.auth.verifyChallenge(first.challengeToken, value);
    assert.ok(f.auth.session(signed.token));
    const second = await f.auth.login(
      { email: "owner@example.com", password },
      "fixture",
    );
    assert.throws(
      () => f.auth.verifyChallenge(second.challengeToken, value),
      /already used/,
    );
    f.advance();
    const enrolled = await f.auth.startEnrollment(
        signed.token,
        password,
        token(f.enrollment.secret, f.now()),
      ),
      setup = await f.auth.enrollment(enrolled.challengeToken),
      fresh = f.auth.completeEnrollment(
        enrolled.challengeToken,
        token(setup.secret, f.now()),
      );
    assert.equal(f.auth.session(signed.token), null);
    const login = await f.auth.login(
        { email: "owner@example.com", password },
        "fixture",
      ),
      recovered = f.auth.verifyChallenge(
        login.challengeToken,
        fresh.recoveryCodes[0],
      );
    assert.equal(recovered.recoveryUsed, true);
    const repeated = await f.auth.login(
      { email: "owner@example.com", password },
      "fixture",
    );
    assert.throws(
      () =>
        f.auth.verifyChallenge(repeated.challengeToken, fresh.recoveryCodes[0]),
      /already used/,
    );
  } finally {
    f.auth.close();
  }
});
test("expired challenges and idle admin sessions fail closed; verification attempts survive a new auth instance", async () => {
  const f = await fixture();
  try {
    const valid = f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    for (let i = 0; i < 61; i++) f.advance();
    assert.equal(f.auth.session(valid.token), null);
    const pending = await f.auth.login(
      { email: "owner@example.com", password },
      "fixture",
    );
    for (let i = 0; i < 5; i++)
      assert.throws(() =>
        f.auth.verifyChallenge(pending.challengeToken, "bad"),
      );
    const another = new AdminAuth({
      file: f.file,
      requireMfa: true,
      clock: f.now,
    });
    try {
      assert.throws(
        () => another.readChallenge(pending.challengeToken),
        /expired/,
      );
    } finally {
      another.close();
    }
  } finally {
    f.auth.close();
  }
});
test("encrypted recovery delivery resets password once, revokes sessions and preserves MFA", async () => {
  const f = await fixture();
  try {
    const enrolled = f.auth.completeEnrollment(
        f.login.challengeToken,
        token(f.enrollment.secret, f.now()),
      ),
      sent = [];
    const configuration = {
      read: () => ({ data: { publicUrl: "https://agentibe.example" } }),
      mailStatus: () => ({ outboundEnabled: true }),
      sendEmail: async (value) => sent.push(value),
    };
    const unknown = await f.auth.requestRecovery(
      "missing@example.com",
      "https://agentibe.example",
      configuration,
      "fixture",
    );
    const known = await f.auth.requestRecovery(
      "owner@example.com",
      "https://agentibe.example",
      configuration,
      "fixture",
    );
    assert.deepEqual(known, unknown);
    const row = f.auth.db.prepare("SELECT * FROM admin_password_resets").get();
    assert.ok(!row.data.includes("owner@example.com"));
    const secret = f.auth.open("reset:" + row.token_hash, row.data),
      reset = new URLSearchParams(new URL(secret.url).hash.slice(1)).get(
        "token",
      );
    assert.ok(!readFileSync(f.file).includes(Buffer.from(reset)));
    await f.auth.processRecovery(configuration);
    assert.equal(sent.length, 1);
    assert.equal(
      f.auth.db.prepare("SELECT data FROM admin_password_resets").get().data,
      "{}",
    );
    await f.auth.resetPassword(
      reset,
      "A new private password 2026",
      "A new private password 2026",
    );
    assert.equal(f.auth.session(enrolled.token), null);
    assert.ok(f.auth.factor(enrolled.user.id));
    await assert.rejects(
      f.auth.resetPassword(
        reset,
        "Another new password 2026",
        "Another new password 2026",
      ),
      /expired/,
    );
    const login = await f.auth.login(
      { email: "owner@example.com", password: "A new private password 2026" },
      "fixture",
    );
    assert.equal(login.next, "verify");
  } finally {
    f.auth.close();
  }
});
test("operator permissions default deny writes, isolate finance and preserve the last active owner", async () => {
  const f = await fixture();
  try {
    const owner = f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    assert.throws(
      () =>
        authorizeAdminRequest(
          { operatorRole: "support" },
          "/api/admin/collection",
          "POST",
          { action: "run" },
        ),
      /does not permit/,
    );
    assert.throws(
      () =>
        authorizeAdminRequest(
          { operatorRole: "auditor" },
          "/api/admin/action",
          "POST",
          { action: "receipt" },
        ),
      /does not permit/,
    );
    assert.throws(
      () =>
        authorizeAdminRequest(
          { operatorRole: "operations" },
          "/api/admin/configuration",
          "POST",
          { action: "save_google" },
        ),
      /does not permit/,
    );
    assert.throws(
      () =>
        authorizeAdminRequest(
          { operatorRole: "owner" },
          "/api/admin/unknown",
          "GET",
        ),
      /does not permit/,
    );
    assert.doesNotThrow(() =>
      authorizeAdminRequest(
        { operatorRole: "support" },
        "/api/admin/action",
        "POST",
        { action: "reply" },
      ),
    );
    const snapshot = scopedAdminSnapshot(
      {
        finance: { orders: ["private"] },
        support: [],
        buyers: [],
        audit: [],
        pilotReviews: [],
        reviews: [],
        supplierQueries: [],
      },
      { operatorRole: "support" },
    );
    assert.deepEqual(snapshot.finance.orders, []);
    assert.ok(adminRoles.finance.includes("finance"));
    f.advance();
    await assert.rejects(
      f.auth.updateOperator(owner.token, {
        id: owner.user.id,
        operatorRole: "support",
        active: true,
        password,
        code: token(f.enrollment.secret, f.now()),
        confirm: true,
      }),
      /at least one active owner/,
    );
    assert.equal(f.auth.identity(owner.user.id).operator_role, "owner");
  } finally {
    f.auth.close();
  }
});

test("a reset link expiring during password hashing cannot commit a credential change", async () => {
  const f = await fixture();
  try {
    const configuration = {
      read: () => ({ data: { publicUrl: "https://agentibe.example" } }),
      mailStatus: () => ({ outboundEnabled: true }),
    };
    await f.auth.requestRecovery(
      "owner@example.com",
      "https://agentibe.example",
      configuration,
      "fixture",
    );
    const row = f.auth.db.prepare("SELECT * FROM admin_password_resets").get(),
      data = f.auth.open("reset:" + row.token_hash, row.data),
      reset = new URLSearchParams(new URL(data.url).hash.slice(1)).get("token");
    const before = f.auth.db
      .prepare("SELECT password_hash FROM buyer_users WHERE email=?")
      .get("owner@example.com").password_hash;
    f.auth.db
      .prepare("UPDATE admin_password_resets SET expires=?")
      .run(f.now() + 1000);
    const task = f.auth.resetPassword(
      reset,
      "Another private password 2026",
      "Another private password 2026",
    );
    f.advance();
    await assert.rejects(task, /expired/);
    assert.equal(
      f.auth.db
        .prepare("SELECT password_hash FROM buyer_users WHERE email=?")
        .get("owner@example.com").password_hash,
      before,
    );
    assert.equal(
      f.auth.db.prepare("SELECT used FROM admin_password_resets").get().used,
      null,
    );
  } finally {
    f.auth.close();
  }
});

test("passive dashboard reads do not keep an unattended admin session alive", async () => {
  const f = await fixture();
  try {
    const proof = f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    for (let minute = 0; minute < 29; minute++) {
      f.advance();
      f.advance();
      assert.ok(f.auth.session(proof.token));
    }
    f.advance();
    f.advance();
    assert.equal(f.auth.session(proof.token), null);
  } finally {
    f.auth.close();
  }
});
test("sensitive changes require a fresh proof after five minutes without extending the session absolute lifetime", async () => {
  const f = await fixture();
  try {
    const proof = f.auth.completeEnrollment(
      f.login.challengeToken,
      token(f.enrollment.secret, f.now()),
    );
    f.auth.requireRecent(proof.token);
    for (let i = 0; i < 12; i++) f.advance();
    assert.ok(f.auth.session(proof.token));
    assert.throws(
      () => f.auth.requireRecent(proof.token),
      (error) => error.status === 428 && error.reauthRequired,
    );
    await assert.rejects(
      f.auth.reauthenticate(
        proof.token,
        "wrong",
        token(f.enrollment.secret, f.now()),
      ),
      /incorrect/,
    );
    assert.throws(
      () => f.auth.requireRecent(proof.token),
      (error) => error.status === 428,
    );
    const result = await f.auth.reauthenticate(
      proof.token,
      password,
      token(f.enrollment.secret, f.now()),
    );
    assert.equal(result.verified, true);
    assert.doesNotThrow(() => f.auth.requireRecent(proof.token));
  } finally {
    f.auth.close();
  }
});

test("only the configured local proxy can supply the admin client address", async () => {
  const { adminClientAddress } = await import("../src/admin-http.mjs"),
    settings = { publicOrigin: "https://agentibe.example" };
  const request = {
    socket: { remoteAddress: "127.0.0.1" },
    headers: { host: "agentibe.example", "x-real-ip": "198.51.100.42" },
  };
  assert.equal(adminClientAddress(request, settings), "198.51.100.42");
  assert.equal(
    adminClientAddress(
      { ...request, socket: { remoteAddress: "192.0.2.10" } },
      settings,
    ),
    "192.0.2.10",
  );
  assert.equal(
    adminClientAddress(
      {
        ...request,
        headers: { ...request.headers, host: "unrelated.example" },
      },
      settings,
    ),
    "127.0.0.1",
  );
  assert.equal(
    adminClientAddress(
      {
        ...request,
        headers: {
          ...request.headers,
          "x-real-ip": "198.51.100.42,192.0.2.10",
        },
      },
      settings,
    ),
    "127.0.0.1",
  );
});
