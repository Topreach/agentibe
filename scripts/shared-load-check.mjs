import { SharedPostgres } from "../backend/src/shared/postgres.mjs";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
const connectionString = process.env.AGENTIBE_TEST_PG_URL,
  url = new URL(connectionString);
if (
  process.env.AGENTIBE_SHARED_LOAD_TEST !== "1" ||
  !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
)
  throw Error("Explicit loopback test database required.");
const store = new SharedPostgres({ connectionString, max: 20 }),
  tenant = "load-" + randomUUID(),
  queue = "load-" + randomUUID(),
  workers = [];
try {
  await store.migrate();
  const times = [],
    count = 5000;
  let next = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: 32 }, async () => {
      while (next < count) {
        const index = next++,
          at = performance.now();
        await store.put("load_document", tenant, "record-" + index, {
          index,
          value: "x".repeat(200),
        });
        times.push(performance.now() - at);
      }
    }),
  );
  const writesMs = performance.now() - started;
  times.sort((a, b) => a - b);
  const jobs = 1000;
  next = 0;
  await Promise.all(
    Array.from({ length: 16 }, async () => {
      while (next < jobs) {
        const index = next++;
        await store.enqueue(tenant, queue, "job-" + index, { index });
      }
    }),
  );
  const jobStart = performance.now();
  for (let i = 0; i < 4; i++)
    workers.push(
      fork(
        fileURLToPath(
          new URL("../backend/integration/worker-fixture.mjs", import.meta.url),
        ),
        [],
        {
          windowsHide: true,
          stdio: ["ignore", "ignore", "pipe", "ipc"],
          env: {
            SystemRoot: process.env.SystemRoot,
            PATH: process.env.PATH,
            AGENTIBE_TEST_PG_URL: connectionString,
            AGENTIBE_TEST_QUEUE: queue,
            AGENTIBE_TEST_WORKER: "load-worker-" + i,
          },
        },
      ),
    );
  let completed = 0;
  while (performance.now() - jobStart < 60000) {
    const { rows } = await store.pool.query(
      "SELECT count(*) AS n FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue=$2 AND state='completed'",
      [tenant, queue],
    );
    completed = Number(rows[0].n);
    if (completed === jobs) break;
    await pause(100);
  }
  assert.equal(completed, jobs);
  const { rows } = await store.pool.query(
    "SELECT count(*) AS n FROM agentibe_shared_documents WHERE domain='worker_effect' AND tenant_id=$1",
    [tenant],
  );
  assert.equal(Number(rows[0].n), jobs);
  console.log(
    JSON.stringify(
      {
        scope:
          "Local PostgreSQL component test; excludes application HTTP, external suppliers, AI and production network",
        documents: count,
        writeConcurrency: 32,
        writesMs: Math.round(writesMs),
        writeP50Ms: times[2499],
        writeP95Ms: times[4749],
        writeP99Ms: times[4949],
        workerProcesses: 4,
        jobs,
        completed,
        uniqueEffects: Number(rows[0].n),
        jobsMs: Math.round(performance.now() - jobStart),
      },
      null,
      2,
    ),
  );
} finally {
  for (const child of workers) {
    if (child.exitCode !== null || child.signalCode !== null) continue;
    const done = new Promise((resolve) => child.once("exit", resolve));
    child.send("stop");
    await Promise.race([done, pause(3000)]);
    if (child.exitCode === null && child.signalCode === null)
      child.kill("SIGKILL");
  }
  await store.close();
}
