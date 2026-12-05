import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
export class SharedWorker {
  constructor({
    store,
    handlers,
    id = "worker-" + randomUUID(),
    concurrency = 4,
    leaseMs = 30000,
    timeoutMs = 20000,
    pollMs = 500,
    onEvent = () => {},
  }) {
    if (
      !store ||
      !handlers ||
      !Object.keys(handlers).length ||
      Object.values(handlers).some((fn) => typeof fn !== "function")
    )
      throw Error("Worker handlers are required.");
    if (
      !Number.isInteger(concurrency) ||
      concurrency < 1 ||
      concurrency > 32 ||
      !Number.isInteger(leaseMs) ||
      leaseMs < 100 ||
      leaseMs > 300000 ||
      !Number.isInteger(timeoutMs) ||
      timeoutMs < 50 ||
      timeoutMs > 300000 ||
      !Number.isInteger(pollMs) ||
      pollMs < 20 ||
      pollMs > 60000
    )
      throw Error("Invalid worker limits.");
    Object.assign(this, {
      store,
      handlers,
      id,
      concurrency,
      leaseMs,
      timeoutMs,
      pollMs,
      onEvent,
    });
    this.busy = false;
  }
  event(value) {
    try {
      this.onEvent(value);
    } catch {}
  }
  async once({ signal } = {}) {
    if (this.busy || signal?.aborted) return { claimed: 0 };
    this.busy = true;
    try {
      const jobs = await this.store.claim(this.id, Object.keys(this.handlers), {
        limit: this.concurrency,
        leaseMs: this.leaseMs,
      });
      await Promise.all(jobs.map((job) => this.execute(job, signal)));
      return { claimed: jobs.length };
    } finally {
      this.busy = false;
    }
  }
  async execute(job, outerSignal) {
    const controller = new AbortController(),
      abort = () => controller.abort(Error("worker_stopping"));
    if (outerSignal?.aborted) abort();
    else outerSignal?.addEventListener("abort", abort, { once: true });
    let heartbeatBusy = false;
    const heartbeat = setInterval(
      async () => {
        if (heartbeatBusy || controller.signal.aborted) return;
        heartbeatBusy = true;
        try {
          if (
            !(await this.store.heartbeat(job.id, job.lease_token, this.leaseMs))
          )
            controller.abort(Error("lease_lost"));
        } catch {
          controller.abort(Error("lease_unavailable"));
        } finally {
          heartbeatBusy = false;
        }
      },
      Math.max(25, Math.floor(this.leaseMs / 3)),
    );
    const timeout = setTimeout(
      () => controller.abort(Error("handler_timeout")),
      this.timeoutMs,
    );
    this.event({
      event: "claimed",
      id: job.id,
      queue: job.queue,
      attempt: job.attempts,
    });
    let committed = false;
    let commitAttempted = false;
    try {
      const cancelled = new Promise((_, reject) => {
        if (controller.signal.aborted) reject(controller.signal.reason);
        else
          controller.signal.addEventListener(
            "abort",
            () => reject(controller.signal.reason),
            { once: true },
          );
      });
      const result = await Promise.race([
        Promise.resolve().then(() => {
          if (controller.signal.aborted) throw controller.signal.reason;
          return this.handlers[job.queue](job.payload, {
            signal: controller.signal,
            id: job.id,
            requestId: job.request_id,
            tenantId: job.tenant_id,
            attempt: job.attempts,
            commit: async (operation) => {
              if (commitAttempted || controller.signal.aborted)
                throw Error("job_commit_unavailable");
              commitAttempted = true;
              committed = await this.store.completeTransaction(
                job.id,
                job.lease_token,
                async (client, current) => {
                  if (controller.signal.aborted) throw controller.signal.reason;
                  const result = await operation(client, current);
                  if (controller.signal.aborted) throw controller.signal.reason;
                  return result;
                },
              );
              if (!committed) throw Error("lease_lost");
              return true;
            },
          });
        }),
        cancelled,
      ]);
      const acknowledged =
        committed ||
        (await this.store.acknowledge(job.id, job.lease_token, result ?? {}));
      this.event({
        event: acknowledged ? "completed" : "lease_lost",
        id: job.id,
        queue: job.queue,
      });
    } catch (error) {
      const candidate = controller.signal.aborted
          ? controller.signal.reason?.message
          : error?.code,
        code = /^[-a-zA-Z0-9_:.]{1,80}$/.test(candidate || "")
          ? candidate
          : "handler_failed";
      await this.store
        .retry(
          job.id,
          job.lease_token,
          code,
          Math.min(60000, 500 * 2 ** Math.min(job.attempts, 7)),
        )
        .catch(() => {});
      this.event({
        event: "retry_or_dead",
        id: job.id,
        queue: job.queue,
        code,
      });
    } finally {
      clearTimeout(timeout);
      clearInterval(heartbeat);
      outerSignal?.removeEventListener("abort", abort);
    }
  }
  async run({ signal } = {}) {
    while (!signal?.aborted) {
      try {
        const result = await this.once({ signal });
        if (result.claimed) continue;
      } catch {
        this.event({ event: "database_unavailable" });
      }
      try {
        await delay(this.pollMs, undefined, { signal });
      } catch {
        if (!signal?.aborted) throw Error("Worker wait failed.");
      }
    }
  }
}
