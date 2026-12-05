import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { SharedPostgres } from "../src/shared/postgres.mjs";
const connectionString = process.env.AGENTIBE_TEST_PG_URL;
if (!connectionString)
  throw Error(
    "AGENTIBE_TEST_PG_URL must point to an isolated PostgreSQL test cluster.",
  );
const tenant = "test-" + randomUUID(),
  a = new SharedPostgres({ connectionString }),
  b = new SharedPostgres({ connectionString });
await a.migrate();
await b.migrate();
test.after(async () => {
  await a.close();
  await b.close();
});
test("two independent connections enforce optimistic revisions and tenant isolation", async () => {
  const doc = await a.put("supplier", tenant, "one", { name: "Fixture" });
  const writes = await Promise.allSettled([
    a.put(
      "supplier",
      tenant,
      "one",
      { name: "First" },
      { revision: doc.revision },
    ),
    b.put(
      "supplier",
      tenant,
      "one",
      { name: "Second" },
      { revision: doc.revision },
    ),
  ]);
  assert.equal(writes.filter((v) => v.status === "fulfilled").length, 1);
  assert.equal(writes.find((v) => v.status === "rejected").reason.status, 409);
  assert.equal(await b.get("supplier", "another-tenant", "one"), null);
  assert.equal((await b.page("supplier", tenant)).items.length, 1);
});
test("shared document and job writes roll back together", async () => {
  await assert.rejects(
    a.transaction(async (client) => {
      await a.put(
        "supplier",
        tenant,
        "rollback",
        { name: "Rollback" },
        { client },
      );
      await a.enqueue(tenant, "test-jobs", "rollback", {}, { client });
      throw Error("Rollback");
    }),
    /Rollback/,
  );
  assert.equal(await a.get("supplier", tenant, "rollback"), null);
  const { rows } = await a.pool.query(
    "SELECT count(*) AS count FROM agentibe_shared_jobs WHERE tenant_id=$1 AND request_id=$2",
    [tenant, "rollback"],
  );
  assert.equal(rows[0].count, "0");
});
test("competing workers receive disjoint jobs and retries keep one durable job", async () => {
  const queue = "queue-" + randomUUID();
  await Promise.all(
    Array.from({ length: 40 }, (_, i) =>
      a.enqueue(tenant, queue, "request-" + i, { number: i }),
    ),
  );
  const replay = await a.enqueue(tenant, queue, "request-0", { number: 0 });
  assert.ok(replay.id);
  await assert.rejects(
    a.enqueue(tenant, queue, "request-0", { number: 999 }),
    (e) => e.status === 409,
  );
  const [first, second] = await Promise.all([
    a.claim("worker-a", [queue], { limit: 20 }),
    b.claim("worker-b", [queue], { limit: 20 }),
  ]);
  assert.equal(first.length + second.length, 40);
  assert.equal(new Set([...first, ...second].map((j) => j.id)).size, 40);
  for (const job of first)
    assert.equal(await a.acknowledge(job.id, job.lease_token), true);
  for (const job of second)
    assert.equal(await b.acknowledge(job.id, job.lease_token), true);
});
test("expired worker leases are reclaimed and old workers cannot acknowledge replacement work", async () => {
  const queue = "lease-" + randomUUID();
  await a.enqueue(tenant, queue, "recover", { value: 1 });
  const [old] = await a.claim("worker-old", [queue], { leaseMs: 100 });
  await a.pool.query("SELECT pg_sleep(0.2)");
  const [replacement] = await b.claim("worker-new", [queue], { leaseMs: 5000 });
  assert.equal(replacement.id, old.id);
  assert.notEqual(replacement.lease_token, old.lease_token);
  assert.equal(await a.acknowledge(old.id, old.lease_token), false);
  assert.equal(
    await b.acknowledge(replacement.id, replacement.lease_token),
    true,
  );
});
test("exhausted leases reach a dead-letter state instead of retrying forever", async () => {
  const queue = "dead-" + randomUUID();
  await a.enqueue(tenant, queue, "dead", {}, { maxAttempts: 1 });
  const [job] = await a.claim("crashed", [queue], { leaseMs: 100 });
  await a.pool.query("SELECT pg_sleep(0.2)");
  assert.deepEqual(await b.claim("next", [queue]), []);
  const { rows } = await a.pool.query(
    "SELECT state FROM agentibe_shared_jobs WHERE id=$1",
    [job.id],
  );
  assert.equal(rows[0].state, "dead");
});

test(
  "a replacement Node worker finishes jobs after another process is killed",
  { timeout: 20000 },
  async () => {
    const { fork } = await import("node:child_process");
    const { fileURLToPath } = await import("node:url");
    const { setTimeout: pause } = await import("node:timers/promises");
    const queue = "process-" + randomUUID(),
      workers = [];
    const start = (id, paused = false) => {
      const child = fork(
        fileURLToPath(new URL("./worker-fixture.mjs", import.meta.url)),
        [],
        {
          windowsHide: true,
          stdio: ["ignore", "ignore", "pipe", "ipc"],
          env: {
            SystemRoot: process.env.SystemRoot,
            PATH: process.env.PATH,
            AGENTIBE_TEST_PG_URL: connectionString,
            AGENTIBE_TEST_QUEUE: queue,
            AGENTIBE_TEST_WORKER: id,
            AGENTIBE_TEST_PAUSE: paused ? "1" : "0",
          },
        },
      );
      workers.push(child);
      return child;
    };
    try {
      for (let i = 0; i < 12; i++)
        await a.enqueue(tenant, queue, "process-job-" + i, { number: i });
      const crashed = start("crash-worker", true);
      await new Promise((resolve, reject) => {
        crashed.on("message", (message) => {
          if (message.event === "claimed") resolve();
        });
        crashed.once("error", reject);
        crashed.once("exit", (code) =>
          reject(Error("Worker exited before claiming: " + code)),
        );
      });
      const exited = new Promise((resolve) => crashed.once("exit", resolve));
      crashed.kill("SIGKILL");
      await exited;
      const replacement = start("replacement-worker");
      const deadline = Date.now() + 12000;
      let completed = 0;
      while (Date.now() < deadline) {
        const { rows } = await a.pool.query(
          "SELECT count(*) AS count FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue=$2 AND state='completed'",
          [tenant, queue],
        );
        completed = Number(rows[0].count);
        if (completed === 12) break;
        await pause(100);
      }
      assert.equal(completed, 12);
      const effects = await a.page("worker_effect", tenant, { limit: 100 });
      assert.equal(effects.items.length, 12);
      assert.equal(new Set(effects.items.map((row) => row.id)).size, 12);
    } finally {
      for (const child of workers) {
        if (child.exitCode !== null || child.signalCode !== null) continue;
        const stopped = new Promise((resolve) => child.once("exit", resolve));
        child.send("stop");
        await Promise.race([stopped, pause(3000)]);
        if (child.exitCode === null && child.signalCode === null)
          child.kill("SIGKILL");
      }
    }
  },
);

test("job replay ignores object key order but cannot silently change retry policy", async () => {
  const queue = "canonical-" + randomUUID(),
    first = await a.enqueue(
      tenant,
      queue,
      "ordered",
      { a: 1, b: 2 },
      { maxAttempts: 2 },
    );
  assert.equal(
    (
      await b.enqueue(
        tenant,
        queue,
        "ordered",
        { b: 2, a: 1 },
        { maxAttempts: 2 },
      )
    ).id,
    first.id,
  );
  await assert.rejects(
    b.enqueue(tenant, queue, "ordered", { a: 1, b: 2 }, { maxAttempts: 3 }),
    (e) => e.status === 409,
  );
});
