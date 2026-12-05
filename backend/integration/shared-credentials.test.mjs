import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedCredentials } from "../src/shared/credentials.mjs";
import { connectionRevision } from "../src/connection-revision.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("Isolated PostgreSQL test database required.");
const a = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  }),
  b = new SharedPostgres({
    connectionString: process.env.AGENTIBE_TEST_PG_URL,
  });
const keyRing = () => {
  const current = "old-" + randomUUID().slice(0, 8);
  return { current, keys: { [current]: randomBytes(32) } };
};
await new SharedCredentials({ store: a, keyRing: keyRing() }).migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
const roles = (id) => ({
  owner: { role: "supplier", id, accountId: id },
  integration: { role: "integration", id: "search-service", accountId: id },
});

test("shared credentials are encrypted at rest, write-only for suppliers and isolated per account and website", async () => {
  const ring = keyRing(),
    one = new SharedCredentials({ store: a, keyRing: ring }),
    two = new SharedCredentials({ store: b, keyRing: ring }),
    id = "supplier-" + randomUUID(),
    actor = roles(id),
    secret = "fixture-private-token-" + randomUUID();
  const saved = await one.save(id, "website-one", secret, actor.owner);
  assert.deepEqual(Object.keys(saved).sort(), [
    "stored",
    "updatedAt",
    "version",
  ]);
  assert.equal(saved.stored, true);
  const raw = (
    await a.pool.query(
      "SELECT * FROM agentibe_supplier_credentials WHERE supplier_id=$1",
      [id],
    )
  ).rows[0];
  assert.ok(!raw.cipher.includes(Buffer.from(secret)));
  assert.equal(raw.iv.length, 12);
  assert.equal(raw.tag.length, 16);
  assert.equal(await two.read(id, "website-one", actor.integration), secret);
  await assert.rejects(
    two.read(id, "website-one", actor.owner),
    (e) => e.status === 403,
  );
  await assert.rejects(
    two.read(id, "website-one", roles("other").integration),
    (e) => e.status === 403,
  );
  await one.save(
    id,
    "website-two",
    "fixture-second-token-" + randomUUID(),
    actor.owner,
  );
  assert.notEqual(
    await two.read(id, "website-one", actor.integration),
    await two.read(id, "website-two", actor.integration),
  );
});

test("authenticated encryption rejects ciphertext moved to another website", async () => {
  const one = new SharedCredentials({ store: a, keyRing: keyRing() }),
    id = "supplier-" + randomUUID(),
    actor = roles(id);
  await one.save(
    id,
    "website-one",
    "fixture-first-token-" + randomUUID(),
    actor.owner,
  );
  await one.save(
    id,
    "website-two",
    "fixture-second-token-" + randomUUID(),
    actor.owner,
  );
  await a.pool.query(
    "UPDATE agentibe_supplier_credentials target SET cipher=source.cipher,iv=source.iv,tag=source.tag FROM agentibe_supplier_credentials source WHERE target.supplier_id=$1 AND target.website_id='website-two' AND source.supplier_id=$1 AND source.website_id='website-one'",
    [id],
  );
  await assert.rejects(
    one.read(id, "website-two", actor.integration),
    (e) =>
      e.status === 503 &&
      e.message ===
        "Credential is unavailable. Check the configured encryption key ring.",
  );
});

test("wrapping-key rotation preserves connection revision while credential revocation changes it on every server", async () => {
  const ring = keyRing(),
    newKid = "new-" + randomUUID().slice(0, 8),
    newKey = randomBytes(32),
    writer = new SharedCredentials({ store: a, keyRing: ring }),
    rotator = new SharedCredentials({
      store: b,
      keyRing: { current: newKid, keys: { ...ring.keys, [newKid]: newKey } },
    });
  const id = "supplier-" + randomUUID(),
    actor = roles(id),
    secret = "fixture-rotation-token-" + randomUUID(),
    saved = await writer.save(id, "website-one", secret, actor.owner);
  const site = {
      accountId: id,
      id: "website-one",
      url: "https://fixture.example.com",
      setup: { connectionDraft: { id: "fixture" } },
    },
    before = connectionRevision(site, saved.version).id;
  await assert.rejects(
    rotator.rewrap(ring.current, { limit: 1 }, actor.owner),
    (e) => e.status === 403,
  );
  assert.equal(
    (
      await rotator.rewrap(
        ring.current,
        { limit: 1 },
        { role: "admin", id: "key-administrator" },
      )
    ).processed,
    1,
  );
  const meta = await rotator.meta(id, "website-one", actor.owner);
  assert.equal(meta.version, saved.version);
  assert.equal(connectionRevision(site, meta.version).id, before);
  const newOnly = new SharedCredentials({
    store: a,
    keyRing: { current: newKid, keys: { [newKid]: newKey } },
  });
  assert.equal(
    await newOnly.read(id, "website-one", actor.integration, {
      expectedVersion: saved.version,
    }),
    secret,
  );
  const revoked = await rotator.revoke(id, "website-one", actor.owner, {
    expectedVersion: saved.version,
  });
  assert.equal(revoked.stored, false);
  assert.notEqual(revoked.version, saved.version);
  assert.equal(await newOnly.read(id, "website-one", actor.integration), null);
  await assert.rejects(
    newOnly.read(id, "website-one", actor.integration, {
      expectedVersion: saved.version,
    }),
    (e) => e.status === 409,
  );
  assert.notEqual(connectionRevision(site, revoked.version).id, before);
});

test("concurrent credential replacements reject stale writes instead of overwriting another tab", async () => {
  const ring = keyRing(),
    one = new SharedCredentials({ store: a, keyRing: ring }),
    two = new SharedCredentials({ store: b, keyRing: ring }),
    id = "supplier-" + randomUUID(),
    actor = roles(id);
  const initial = await one.save(
      id,
      "website-one",
      "fixture-initial-token-" + randomUUID(),
      actor.owner,
    ),
    alpha = "fixture-new-alpha-" + randomUUID(),
    beta = "fixture-new-beta-" + randomUUID();
  const results = await Promise.allSettled([
    one.save(id, "website-one", alpha, actor.owner, {
      expectedVersion: initial.version,
    }),
    two.save(id, "website-one", beta, actor.owner, {
      expectedVersion: initial.version,
    }),
  ]);
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.equal(
    results.find((result) => result.status === "rejected").reason.status,
    409,
  );
  assert.equal(
    await two.read(id, "website-one", actor.integration),
    results[0].status === "fulfilled" ? alpha : beta,
  );
  await assert.rejects(
    one.revoke(id, "website-one", actor.owner, {
      expectedVersion: initial.version,
    }),
    (e) => e.status === 409,
  );
});
