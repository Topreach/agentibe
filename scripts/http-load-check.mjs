import { createPreviewServer } from "./dev-server.mjs";
import { performance } from "node:perf_hooks";
const count = Number(process.argv[2] || 5000),
  concurrency = Number(process.argv[3] || 32);
if (
  !Number.isInteger(count) ||
  count < 1 ||
  count > 100000 ||
  !Number.isInteger(concurrency) ||
  concurrency < 1 ||
  concurrency > 100
)
  throw Error("Use 1–100000 requests and 1–100 concurrent clients.");
const server = createPreviewServer();
await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});
const origin = "http://127.0.0.1:" + server.address().port,
  paths = ["/", "/supply", "/buy", "/api/runtime"],
  times = [];
let next = 0,
  errors = 0;
try {
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (next < count) {
        const index = next++,
          at = performance.now();
        try {
          const response = await fetch(origin + paths[index % paths.length], {
            signal: AbortSignal.timeout(10000),
          });
          await response.arrayBuffer();
          if (response.status !== 200) errors++;
        } catch {
          errors++;
        }
        times.push(performance.now() - at);
      }
    }),
  );
  times.sort((a, b) => a - b);
  const durationMs = performance.now() - started;
  console.log(
    JSON.stringify(
      {
        scope:
          "Local public homepage/role HTML and runtime endpoint only; excludes authenticated writes, AI, supplier APIs, payments and multi-server application failover",
        requests: count,
        concurrency,
        errors,
        durationMs: Math.round(durationMs),
        requestsPerSecond: Math.round(count / (durationMs / 1000)),
        p50Ms: times[Math.floor(count * 0.5)],
        p95Ms: times[Math.min(count - 1, Math.floor(count * 0.95))],
        p99Ms: times[Math.min(count - 1, Math.floor(count * 0.99))],
      },
      null,
      2,
    ),
  );
  if (errors) process.exitCode = 1;
} finally {
  server.closeIdleConnections();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
