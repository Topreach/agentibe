import { SharedOnboarding } from "../backend/src/shared/onboarding.mjs";
import { migrateSharedCredentials } from "../backend/src/shared/credentials.mjs";
import { SharedAccounts } from "../backend/src/shared/accounts.mjs";
import { SharedMobileAccess } from "../backend/src/shared/mobile-access.mjs";
import { SharedEnquiries } from "../backend/src/shared/enquiries.mjs";
import { SharedAuth } from "../backend/src/shared/auth.mjs";
import { importSharedAuth } from "../backend/src/shared/auth-import.mjs";
import { SharedPostgres } from "../backend/src/shared/postgres.mjs";
import { SharedNotifications } from "../backend/src/shared/notifications.mjs";
import { SharedWorker } from "../backend/src/shared/worker.mjs";
import { importSharedSnapshot } from "../backend/src/shared/import.mjs";
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
let store;
try {
  const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: { backup: { type: "string" } },
    }),
    [command] = positionals;
  if (
    positionals.length !== 1 ||
    ![
      "schema",
      "import",
      "probe",
      "probe-worker",
      "notification-worker",
      "import-auth",
    ].includes(command)
  )
    throw Error(
      "Choose schema, import --backup DIR, probe, probe-worker, notification-worker, or import-auth --backup DIR.",
    );
  const connectionString = process.env.AGENTIBE_SHARED_DATABASE_URL;
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw Error("PostgreSQL configuration required.");
  }
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname),
    ssl = local
      ? false
      : {
          rejectUnauthorized: true,
          ...(process.env.AGENTIBE_SHARED_CA_FILE
            ? {
                ca: await readFile(process.env.AGENTIBE_SHARED_CA_FILE, "utf8"),
              }
            : {}),
        };
  store = new SharedPostgres({ connectionString, ssl });
  if (command === "schema") {
    await store.migrate();
    await new SharedAuth({ store, role: "buyer" }).migrate();
    await new SharedEnquiries({ store }).migrate();
    await new SharedAccounts({ store }).migrate();
    await new SharedOnboarding({ store }).migrate();
    await migrateSharedCredentials(store);
    await new SharedMobileAccess({
      store,
      buyers: new SharedAuth({ store, role: "buyer" }),
      suppliers: new SharedAuth({ store, role: "supplier" }),
    }).migrate();
    console.log(
      JSON.stringify({ schemaPrepared: true, runtimeCutover: false }),
    );
  }
  if (command === "import-auth") {
    if (!values.backup)
      throw Error("Provide a verified offline backup directory.");
    console.log(JSON.stringify(await importSharedAuth(store, values.backup)));
  }
  if (command === "import") {
    if (!values.backup)
      throw Error("Provide a verified offline backup directory.");
    console.log(
      JSON.stringify(await importSharedSnapshot(store, values.backup)),
    );
  }
  if (command === "probe") {
    if (!(await store.health()).writable)
      throw Error("Writable primary required.");
    const result = await store.enqueue("system", "system_probe", randomUUID(), {
      kind: "readiness_probe",
    });
    console.log(JSON.stringify({ probeJob: result.id, runtimeCutover: false }));
  }
  if (["probe-worker", "notification-worker"].includes(command)) {
    if (!(await store.health()).writable)
      throw Error("Writable primary required.");
    const stop = new AbortController();
    for (const signal of ["SIGINT", "SIGTERM"])
      process.once(signal, () => stop.abort());
    const worker = new SharedWorker({
      store,
      concurrency: Number(process.env.AGENTIBE_WORKER_CONCURRENCY || 4),
      handlers:
        command === "notification-worker"
          ? {
              supplier_notification: new SharedNotifications(store).handler(),
              buyer_notification: new SharedNotifications(store, {
                role: "buyer",
              }).handler(),
            }
          : {
              system_probe: async (_payload, context) => {
                try {
                  await store.put("worker_probe", "system", context.id, {
                    requestId: context.requestId,
                  });
                } catch (error) {
                  if (error.status !== 409) throw error;
                }
                return { checked: true };
              },
            },
      onEvent: (event) => {
        if (event.event === "database_unavailable")
          console.error("Shared worker database unavailable; retrying.");
      },
    });
    console.log(
      JSON.stringify({
        workerStarted: true,
        queues:
          command === "notification-worker"
            ? ["supplier_notification", "buyer_notification"]
            : ["system_probe"],
        businessHandlersConnected: command === "notification-worker",
        applicationEventProducersConnected: false,
      }),
    );
    await worker.run({ signal: stop.signal });
  }
} catch (error) {
  const code = /^[A-Z0-9_]{2,30}$/.test(error.code || "")
    ? error.code
    : "operation_failed";
  console.error(
    "Shared operation failed (" +
      code +
      "). Check the private configuration and migration instructions.",
  );
  process.exitCode = 1;
} finally {
  if (store) await store.close();
}
