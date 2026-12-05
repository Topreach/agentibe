import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedNotifications } from "../src/shared/notifications.mjs";
import { SharedWorker } from "../src/shared/worker.mjs";
const connectionString = process.env.AGENTIBE_TEST_PG_URL;
if (!connectionString) throw Error("Isolated test PostgreSQL required.");
const store = new SharedPostgres({ connectionString });
await store.migrate();
test.after(() => store.close());

test("business notification worker commits one tenant notification and completion together", async () => {
  const tenant = "notice-" + randomUUID(),
    notices = new SharedNotifications(store);
  const scheduled = await notices.schedule(tenant, "enquiry-1", {
    title: "New enquiry",
    message: "A buyer has requested a quotation.",
    websiteId: "site-1",
  });
  assert.equal(
    (
      await notices.schedule(tenant, "enquiry-1", {
        title: "New enquiry",
        message: "A buyer has requested a quotation.",
        websiteId: "site-1",
      })
    ).id,
    scheduled.id,
  );
  const events = [];
  const worker = new SharedWorker({
    store,
    handlers: { supplier_notification: notices.handler() },
    onEvent: (e) => events.push(e),
  });
  for (let i = 0; i < 100; i++) {
    const state = (
      await store.pool.query(
        "SELECT state FROM agentibe_shared_jobs WHERE id=$1",
        [scheduled.id],
      )
    ).rows[0].state;
    if (state === "completed") break;
    await worker.once();
  }
  const page = await notices.page(tenant);
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].data.read, false);
  assert.equal(
    (
      await store.pool.query(
        "SELECT state FROM agentibe_shared_jobs WHERE id=$1",
        [scheduled.id],
      )
    ).rows[0].state,
    "completed",
  );
  assert.equal((await notices.page("another-tenant")).items.length, 0);
  await assert.rejects(
    notices.markRead("another-tenant", page.items[0].id),
    (e) => e.status === 404,
  );
  await notices.markRead(tenant, page.items[0].id);
  assert.equal((await notices.page(tenant)).items[0].data.read, true);
  await worker.once();
  assert.equal((await notices.page(tenant)).items.length, 1);
});

test("expired lease cannot publish, and expiry during write rolls back the notification", async () => {
  const tenant = "fence-" + randomUUID(),
    queue = "fence-" + randomUUID();
  await store.enqueue(tenant, queue, "one", {});
  const [job] = await store.claim("lease-test", [queue], { leaseMs: 100 });
  let called = false;
  await store.pool.query(
    "UPDATE agentibe_shared_jobs SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",
    [job.id],
  );
  assert.equal(
    await store.completeTransaction(job.id, job.lease_token, () => {
      called = true;
    }),
    false,
  );
  assert.equal(called, false);
  const [replacement] = await store.claim("replacement", [queue], {
    leaseMs: 100,
  });
  await assert.rejects(
    store.completeTransaction(
      replacement.id,
      replacement.lease_token,
      async (client) => {
        await store.put(
          "supplier_notification",
          tenant,
          "rolled-back",
          { title: "Do not publish" },
          { client },
        );
        await client.query("SELECT pg_sleep(0.15)");
        return {};
      },
    ),
    (e) => e.status === 409,
  );
  assert.equal(
    await store.get("supplier_notification", tenant, "rolled-back"),
    null,
  );
});

test("expired job cleanup is queue-scoped and does not block on an unrelated worker lock", async () => {
  const tenant = "cleanup-" + randomUUID(),
    first = "first-" + randomUUID(),
    second = "second-" + randomUUID();
  await store.enqueue(tenant, first, "one", {}, { maxAttempts: 1 });
  const [job] = await store.claim("first-worker", [first], { leaseMs: 100 });
  await store.pool.query(
    "UPDATE agentibe_shared_jobs SET lease_until=clock_timestamp()-interval '1 second' WHERE id=$1",
    [job.id],
  );
  await store.enqueue(tenant, second, "two", {});
  await store.transaction(async (client) => {
    await client.query(
      "SELECT id FROM agentibe_shared_jobs WHERE id=$1 FOR UPDATE",
      [job.id],
    );
    const [other] = await store.claim("second-worker", [second]);
    assert.ok(other);
    await store.acknowledge(other.id, other.lease_token);
    assert.equal(
      (
        await client.query(
          "SELECT state FROM agentibe_shared_jobs WHERE id=$1",
          [job.id],
        )
      ).rows[0].state,
      "running",
    );
  });
  await store.claim("first-worker", [first]);
  assert.equal(
    (
      await store.pool.query(
        "SELECT state FROM agentibe_shared_jobs WHERE id=$1",
        [job.id],
      )
    ).rows[0].state,
    "dead",
  );
});
