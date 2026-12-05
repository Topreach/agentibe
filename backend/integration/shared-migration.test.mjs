import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, appendFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, basename, dirname, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { SharedPostgres } from "../src/shared/postgres.mjs";
import { importSharedSnapshot } from "../src/shared/import.mjs";
import { createBackup } from "../../scripts/data-backup.mjs";
if (!process.env.AGENTIBE_TEST_PG_URL)
  throw Error("An isolated AGENTIBE_TEST_PG_URL is required.");
test("verified snapshot import preserves records, skips key material, replays safely and detects corruption", async () => {
  const folder = await mkdtemp(join(tmpdir(), "agentibe-shared-import-")),
    source = join(folder, "source"),
    backup = join(folder, "backup"),
    tenant = "fixture-" + randomUUID(),
    store = new SharedPostgres({
      connectionString: process.env.AGENTIBE_TEST_PG_URL,
    });
  try {
    await store.migrate();
    await mkdir(source);
    const db = new DatabaseSync(join(source, "supplier-dashboard.sqlite"));
    db.exec(
      "CREATE TABLE dashboard_records(id TEXT PRIMARY KEY,account_id TEXT,kind TEXT,data TEXT)",
    );
    db.prepare("INSERT INTO dashboard_records VALUES(?,?,?,?)").run(
      "e1",
      tenant,
      "enquiry",
      JSON.stringify({ description: "Synthetic fixture" }),
    );
    db.close();
    await writeFile(
      join(source, "supplier-vault.key"),
      "fixture-key-not-a-real-secret",
    );
    await writeFile(
      join(source, "supplier-accounts.json"),
      JSON.stringify({
        version: 1,
        accounts: {
          [tenant]: { id: tenant, profile: { businessName: "Fixture" } },
        },
        ledger: [],
        audit: [],
      }),
    );
    await createBackup(source, backup, { stopped: true });
    const report = await importSharedSnapshot(store, backup);
    assert.equal(report.runtimeCutover, false);
    assert.ok(report.skipped.includes("key_material_not_imported"));
    assert.equal(
      report.counts["legacy.supplier-dashboard.dashboard_records"],
      1,
    );
    assert.equal(
      (
        await store.get(
          "legacy.supplier-dashboard.dashboard_records",
          tenant,
          "e1",
        )
      ).data.row.account_id,
      tenant,
    );
    assert.equal(
      (await importSharedSnapshot(store, backup)).migrationId,
      report.migrationId,
    );
    await appendFile(join(backup, "supplier-accounts.json"), "corrupt");
    await assert.rejects(importSharedSnapshot(store, backup), /checksum/);
  } finally {
    await store.close();
    if (
      dirname(resolve(folder)) !== resolve(tmpdir()) ||
      !basename(folder).startsWith("agentibe-shared-import-")
    )
      throw Error("Unsafe test cleanup target");
    await rm(folder, { recursive: true, force: true });
  }
});
