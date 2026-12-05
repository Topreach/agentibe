import { SharedPostgres } from "../src/shared/postgres.mjs";
import { SharedWorker } from "../src/shared/worker.mjs";
const store = new SharedPostgres({
  connectionString: process.env.AGENTIBE_TEST_PG_URL,
  max: 3,
});
await store.migrate();
const stop = new AbortController();
process.on("SIGTERM", () => stop.abort());
process.on("message", (message) => {
  if (message === "stop") stop.abort();
});
const queue = process.env.AGENTIBE_TEST_QUEUE,
  worker = new SharedWorker({
    store,
    id: process.env.AGENTIBE_TEST_WORKER,
    handlers: {
      [queue]: async (_payload, context) => {
        if (process.env.AGENTIBE_TEST_PAUSE === "1")
          await new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, 10000);
            context.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(context.signal.reason);
              },
              { once: true },
            );
          });
        try {
          await store.put(
            "worker_effect",
            context.tenantId,
            context.requestId,
            { job: context.id },
          );
        } catch (e) {
          if (e.status !== 409) throw e;
        }
        return { stored: true };
      },
    },
    concurrency: 2,
    leaseMs: 500,
    timeoutMs: 15000,
    pollMs: 30,
    onEvent: (event) => process.send?.(event),
  });
process.send?.({ event: "ready" });
try {
  await worker.run({ signal: stop.signal });
} finally {
  await store.close();
}
