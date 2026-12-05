import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { once } from "node:events";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedAuth } from "../src/shared/auth.mjs";
import { SharedMobileAccess } from "../src/shared/mobile-access.mjs";
import { createPreviewServer } from "../../scripts/dev-server.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated test PostgreSQL required.");
const a = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  b = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  });
const buyer = new SharedAuth({ store: a, role: "buyer" }),
  buyer2 = new SharedAuth({ store: b, role: "buyer" }),
  supplier = new SharedAuth({ store: a, role: "supplier" }),
  supplier2 = new SharedAuth({ store: b, role: "supplier" });
const first = new SharedMobileAccess({
    store: a,
    buyers: buyer,
    suppliers: supplier,
  }),
  second = new SharedMobileAccess({
    store: b,
    buyers: buyer2,
    suppliers: supplier2,
  });
await first.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const password = "mobile-fixture-password-long-enough";

test("mobile HTTP approval and single-use exchange work on different application servers", async () => {
  const one = createPreviewServer({
      buyerService: buyer,
      mobileAccessService: first,
    }),
    two = createPreviewServer({
      buyerService: buyer2,
      mobileAccessService: second,
    });
  one.listen(0, "127.0.0.1");
  two.listen(0, "127.0.0.1");
  await Promise.all([once(one, "listening"), once(two, "listening")]);
  const origin1 = "http://127.0.0.1:" + one.address().port,
    origin2 = "http://127.0.0.1:" + two.address().port;
  const post = (origin, path, input, cookie) =>
    fetch(origin + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(input),
    });
  try {
    const signup = await post(origin1, "/api/buyer-signup", {
      email: randomUUID() + "@example.com",
      password,
    });
    assert.equal(signup.status, 200);
    const cookie = signup.headers.get("set-cookie").split(";")[0],
      user = (await signup.json()).user;
    const start = await post(origin1, "/api/mobile-access", {
      action: "start",
      role: "buyer",
    });
    assert.equal(start.status, 200);
    const flow = await start.json();
    assert.ok(!flow.authorizationUrl.includes(flow.secret));
    assert.ok(!flow.authorizationUrl.includes(cookie));
    const pending = await post(origin2, "/api/mobile-access", {
      ...flow,
      action: "exchange",
    });
    assert.equal(pending.status, 202);
    const approve = await post(
      origin2,
      "/api/mobile-access",
      { action: "approve", role: "buyer", code: flow.code },
      cookie,
    );
    assert.equal(approve.status, 200);
    const exchange = await post(origin1, "/api/mobile-access", {
      ...flow,
      action: "exchange",
    });
    assert.equal(exchange.status, 200);
    assert.equal((await exchange.json()).user.id, user.id);
    const deviceCookie = exchange.headers.get("set-cookie").split(";")[0];
    assert.notEqual(deviceCookie, cookie);
    assert.equal(
      (
        await (
          await fetch(origin2 + "/api/buyer-session", {
            headers: { Cookie: deviceCookie },
          })
        ).json()
      ).user.id,
      user.id,
    );
    const replay = await post(origin2, "/api/mobile-access", {
      ...flow,
      action: "exchange",
    });
    assert.equal(replay.status, 401);
  } finally {
    await Promise.all([
      new Promise((resolve) => one.close(resolve)),
      new Promise((resolve) => two.close(resolve)),
    ]);
  }
});

test("two device exchanges cannot both consume one approval and secrets are stored only as digests", async () => {
  const account = await buyer.enter(
    "signup",
    { email: randomUUID() + "@example.com", password },
    "mobile-double-fixture",
  );
  const flow = await first.start("buyer", "device-" + randomUUID());
  const stored = (
    await a.pool.query(
      "SELECT secret_hash,code_hash FROM agentibe_mobile_authorizations WHERE id=$1",
      [flow.id],
    )
  ).rows[0];
  assert.equal(
    stored.secret_hash,
    createHash("sha256").update(flow.secret).digest("hex"),
  );
  assert.notEqual(stored.code_hash, flow.code);
  await assert.rejects(
    second.approve(flow.code, "supplier", account.token),
    (e) => e.status === 403,
  );
  await first.approve(flow.code, "buyer", account.token);
  const results = await Promise.allSettled([
    first.exchange(flow),
    second.exchange(flow),
  ]);
  assert.equal(results.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(results.find((v) => v.status === "rejected").reason.status, 401);
});

test("revoked approver sessions, cancelled flows and expired approvals cannot create device sessions", async () => {
  const account = await buyer.enter(
    "signup",
    { email: randomUUID() + "@example.com", password },
    "mobile-revoke-fixture",
  );
  const flow = await first.start("buyer", "device-" + randomUUID());
  await second.approve(flow.code, "buyer", account.token);
  await buyer2.changePassword(account.user.id, password, password + "-new");
  await assert.rejects(first.exchange(flow), (e) => e.status === 401);
  const cancelled = await first.start("buyer", "device-" + randomUUID());
  await second.cancel(cancelled);
  await assert.rejects(first.exchange(cancelled), (e) => e.status === 401);
  const expired = await first.start("buyer", "device-" + randomUUID());
  await a.pool.query(
    "UPDATE agentibe_mobile_authorizations SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1",
    [expired.id],
  );
  await assert.rejects(second.inspect(expired.code), (e) => e.status === 404);
  await assert.rejects(first.exchange(expired), (e) => e.status === 401);
});
