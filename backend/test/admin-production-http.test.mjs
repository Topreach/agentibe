import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { TOTP, Secret } from "otpauth";
import { AdminAuth } from "../src/admin-auth.mjs";
test("production HTTP flow requires enrolment and MFA before private APIs, and enforces roles after login", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agentibe-production-auth-"));
  process.env.NODE_ENV = "production";
  for (const [k, v] of Object.entries({
    AGENTIBE_ADMIN_DB: "admin.sqlite",
    AGENTIBE_AUTH_DB: "supplier.sqlite",
    AGENTIBE_DRAFT_DB: "draft.sqlite",
    AGENTIBE_BUYER_DB: "buyer.sqlite",
    AGENTIBE_SETTINGS_DB: "settings.sqlite",
    AGENTIBE_SETTINGS_KEY_FILE: "settings.key",
    AGENTIBE_OPERATIONS_DB: "operations.sqlite",
    AGENTIBE_DASHBOARD_DB: "dashboard.sqlite",
    AGENTIBE_COMMERCE_DB: "commerce.sqlite",
    AGENTIBE_ACCOUNTS_FILE: "accounts.json",
    AGENTIBE_VAULT_KEY_FILE: "vault.key",
  }))
    process.env[k] = join(dir, v);
  const provision = new AdminAuth({ file: process.env.AGENTIBE_ADMIN_DB }),
    owner = await provision.create(
      "owner@example.com",
      "A private owner password 2026",
    ),
    support = await provision.create(
      "support@example.com",
      "A private support password 2026",
      "support",
    );
  provision.logout(owner.token);
  provision.logout(support.token);
  provision.close();
  const { createPreviewServer } = await import("../../scripts/dev-server.mjs"),
    server = createPreviewServer();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port;
  const call = (path, input, cookie) =>
    fetch(origin + path, {
      method: input ? "POST" : "GET",
      redirect: "manual",
      headers: {
        ...(input
          ? { "Content-Type": "application/json", Origin: origin }
          : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(input ? { body: JSON.stringify(input) } : {}),
    });
  try {
    const login = await call("/api/admin/login", {
        email: "owner@example.com",
        password: "A private owner password 2026",
      }),
      payload = await login.json();
    assert.equal(payload.next, "enroll");
    assert.equal(payload.user, undefined);
    const challenge = login.headers.getSetCookie()[0].split(";")[0];
    assert.match(challenge, /agentibe_admin_challenge=/);
    assert.equal(
      (await call("/api/admin/dashboard", null, challenge)).status,
      401,
    );
    const setup = await (
      await call("/api/admin/auth/challenge", null, challenge)
    ).json();
    assert.equal(setup.next, "enroll");
    const code = new TOTP({
      secret: Secret.fromBase32(setup.secret),
      digits: 6,
      period: 30,
    }).generate();
    const enabled = await call("/api/admin/auth/enroll", { code }, challenge);
    assert.equal(enabled.status, 200);
    const proof = await enabled.json();
    assert.equal(proof.recoveryCodes.length, 10);
    const cookie = enabled.headers
      .getSetCookie()
      .find((v) => v.startsWith("agentibe_admin_session="))
      .split(";")[0];
    assert.equal(
      (await call("/api/admin/dashboard", null, cookie)).status,
      200,
    );
    assert.equal(
      (await call("/api/admin/operators", null, cookie)).status,
      200,
    );
    assert.equal(
      (await call("/api/admin/auth/enroll", { code }, challenge)).status,
      401,
    );
    await call("/api/admin/logout", {}, cookie);
    const pending = await call("/api/admin/login", {
      email: "owner@example.com",
      password: "A private owner password 2026",
    });
    assert.equal((await pending.json()).next, "verify");
    const pendingCookie = pending.headers.getSetCookie()[0].split(";")[0];
    assert.equal(
      (await call("/api/admin/dashboard", null, pendingCookie)).status,
      401,
    );
    const recovered = await call(
      "/api/admin/auth/verify",
      { code: proof.recoveryCodes[0] },
      pendingCookie,
    );
    assert.equal(recovered.status, 200);
    assert.equal((await recovered.json()).recoveryUsed, true);
    const renewedCookie = recovered.headers
      .getSetCookie()
      .find((v) => v.startsWith("agentibe_admin_session="))
      .split(";")[0];
    const inspect = new AdminAuth({
      file: process.env.AGENTIBE_ADMIN_DB,
      requireMfa: true,
    });
    inspect.db.prepare("UPDATE admin_stepup_sessions SET verified_at=0").run();
    inspect.close();
    const save = {
      action: "save_general",
      expectedRevision: 0,
      brandName: "Agentibe fixture",
      supportEmail: "",
      publicUrl: origin,
      defaultLanguage: "en",
      timeZone: "UTC",
    };
    const held = await call("/api/admin/configuration", save, renewedCookie);
    assert.equal(held.status, 428);
    assert.equal((await held.json()).reauthRequired, true);
    const reauthenticated = await call(
      "/api/admin/reauth",
      {
        password: "A private owner password 2026",
        code: proof.recoveryCodes[1],
      },
      renewedCookie,
    );
    assert.equal(reauthenticated.status, 200);
    assert.equal(
      (await call("/api/admin/configuration", save, renewedCookie)).status,
      200,
    );
    const staffLogin = await call("/api/admin/login", {
        email: "support@example.com",
        password: "A private support password 2026",
      }),
      staffChallenge = staffLogin.headers.getSetCookie()[0].split(";")[0],
      staffSetup = await (
        await call("/api/admin/auth/challenge", null, staffChallenge)
      ).json();
    const staffCode = new TOTP({
        secret: Secret.fromBase32(staffSetup.secret),
        digits: 6,
        period: 30,
      }).generate(),
      staffProof = await call(
        "/api/admin/auth/enroll",
        { code: staffCode },
        staffChallenge,
      ),
      staffCookie = staffProof.headers
        .getSetCookie()
        .find((v) => v.startsWith("agentibe_admin_session="))
        .split(";")[0];
    const staff = await (
      await call("/api/admin/dashboard", null, staffCookie)
    ).json();
    assert.equal(staff.finance.orders.length, 0);
    assert.equal(
      (await call("/api/admin/configuration", null, staffCookie)).status,
      403,
    );
    assert.equal(
      (await call("/api/admin/collection", null, staffCookie)).status,
      403,
    );
    assert.equal(
      (await call("/api/admin/operators", null, staffCookie)).status,
      403,
    );
    assert.equal(
      (
        await call(
          "/api/admin/collection",
          { action: "run", confirm: true },
          staffCookie,
        )
      ).status,
      403,
    );
    assert.equal(
      (await call("/api/admin/security", null, staffCookie)).status,
      200,
    );
  } finally {
    await new Promise((r) => server.close(r));
  }
});
