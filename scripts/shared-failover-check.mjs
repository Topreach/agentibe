import net from "node:net";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";
import { SharedPostgres } from "../backend/src/shared/postgres.mjs";
const script = fileURLToPath(
    new URL("../backend/integration/lab/postgres-lab.sh", import.meta.url),
  ),
  lab = "/tmp/agentibe-pg-lab-" + randomUUID(),
  primary = 55442,
  standbyPort = 55443;
const linuxScript =
  process.platform === "win32"
    ? "/mnt/" + script[0].toLowerCase() + script.slice(2).replaceAll("\\", "/")
    : script;
const control = (action) =>
  promisify(execFile)(
    process.platform === "win32" ? "wsl.exe" : "/bin/sh",
    process.platform === "win32"
      ? [
          "-d",
          process.env.AGENTIBE_TEST_WSL || "Ubuntu",
          "--exec",
          "/bin/sh",
          linuxScript,
          action,
          lab,
          String(primary),
          String(standbyPort),
        ]
      : [script, action, lab, String(primary), String(standbyPort)],
    { windowsHide: true, timeout: 60000, maxBuffer: 1048576 },
  );
const ready = async (database) => {
  for (let i = 0; i < 100; i++) {
    try {
      await database.health();
      return;
    } catch {}
    await pause(100);
  }
  throw Error("Local database port did not become ready.");
};
let store,
  standby,
  proxy,
  target = primary;
const sockets = new Set();
try {
  await control("start");
  store = new SharedPostgres({
    connectionString:
      "postgresql://agentibe_lab@127.0.0.1:" + primary + "/postgres",
  });
  await ready(store);
  await store.migrate();
  await control("replica");
  standby = new SharedPostgres({
    connectionString:
      "postgresql://agentibe_lab@127.0.0.1:" + standbyPort + "/postgres",
  });
  await ready(standby);
  assert.equal((await standby.health()).writable, false);
  await store.close();
  proxy = net.createServer((socket) => {
    const upstream = net.connect({ host: "127.0.0.1", port: target });
    sockets.add(socket);
    sockets.add(upstream);
    socket.on("error", () => upstream.destroy());
    upstream.on("error", () => socket.destroy());
    socket.on("close", () => {
      sockets.delete(socket);
      upstream.destroy();
    });
    upstream.on("close", () => {
      sockets.delete(upstream);
      socket.destroy();
    });
    socket.pipe(upstream).pipe(socket);
  });
  await new Promise((resolve, reject) => {
    proxy.once("error", reject);
    proxy.listen(0, "127.0.0.1", resolve);
  });
  store = new SharedPostgres({
    connectionString:
      "postgresql://agentibe_lab@127.0.0.1:" +
      proxy.address().port +
      "/postgres",
  });
  const tenant = "failover-" + randomUUID(),
    queue = "failover-" + randomUUID();
  await store.put("failover_probe", tenant, "committed", {
    value: "preserved",
  });
  const job = await store.enqueue(tenant, queue, "one", { value: "recover" });
  const [old] = await store.claim("before", [queue], { leaseMs: 500 });
  const { rows } = await store.pool.query("SELECT pg_current_wal_lsn() AS lsn");
  let caughtUp = false;
  for (let i = 0; i < 100; i++) {
    const result = await standby.pool.query(
      "SELECT pg_last_wal_replay_lsn()>=$1::pg_lsn AS caught_up",
      [rows[0].lsn],
    );
    if (result.rows[0].caught_up) {
      caughtUp = true;
      break;
    }
    await pause(50);
  }
  assert.equal(caughtUp, true);
  const started = performance.now();
  await control("promote");
  target = standbyPort;
  for (const socket of sockets) socket.destroy();
  let document;
  for (let i = 0; i < 30; i++) {
    try {
      document = await store.get("failover_probe", tenant, "committed");
      if (document) break;
    } catch {}
    await pause(100);
  }
  assert.equal(document?.data.value, "preserved");
  assert.equal((await standby.health()).writable, true);
  assert.equal(await store.acknowledge(old.id, old.lease_token), false);
  const [recovered] = await store.claim("after", [queue], { leaseMs: 5000 });
  assert.equal(recovered.id, job.id);
  assert.equal(
    await store.acknowledge(recovered.id, recovered.lease_token),
    true,
  );
  assert.equal(
    (await store.enqueue(tenant, queue, "one", { value: "recover" })).id,
    job.id,
  );
  await store.put("failover_probe", tenant, "after", { value: "writable" });
  console.log(
    JSON.stringify(
      {
        scope:
          "Isolated controlled PostgreSQL component drill; not automatic production HA or full application failover",
        standbyCaughtUp: true,
        oldPrimaryFenced: true,
        preservedCommittedRecord: true,
        recoveredLeasedJob: true,
        rejectedOldLease: true,
        deduplicatedReplay: true,
        newPrimaryWritable: true,
        elapsedMs: Math.round(performance.now() - started),
      },
      null,
      2,
    ),
  );
} finally {
  if (store) await store.close().catch(() => {});
  if (standby) await standby.close().catch(() => {});
  for (const socket of sockets) socket.destroy();
  if (proxy) await new Promise((resolve) => proxy.close(resolve));
  await control("stop").catch(() => {});
}
