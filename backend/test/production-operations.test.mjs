import{sourceDigest}from'../src/source-digest.mjs';
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  createBackup,
  verifyBackup,
  restoreBackup,
} from "../../scripts/data-backup.mjs";
import { acquireProductionLock } from "../src/production-lock.mjs";
import { productionReadiness } from "../src/production-readiness.mjs";
import { SupplierAuth } from "../src/supplier-auth.mjs";
test("offline backup checks database integrity and hashes; restore never overwrites existing data", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agentibe-backup-"));
  try {
    const source = join(dir, "data"),
      destination = join(dir, "backup"),
      restore = join(dir, "restored");
    await mkdir(source);
    const db = new DatabaseSync(join(source, "fixture.sqlite"));
    db.exec("CREATE TABLE records(id INTEGER);INSERT INTO records VALUES(42)");
    db.close();
    await writeFile(join(source, "fixture.key"), Buffer.alloc(32, 1));
    await writeFile(join(source, "account.json"), "{}");
    await assert.rejects(createBackup(source, destination), /Stop Agentibe/);
    assert.equal(
      (await createBackup(source, destination, { stopped: true })).files,
      3,
    );
    assert.equal((await verifyBackup(destination)).files.length, 3);
    assert.equal((await restoreBackup(destination, restore)).restored, true);
    assert.equal((await readFile(join(restore, "fixture.key"))).length, 32);
    await assert.rejects(
      restoreBackup(destination, restore),
      /not be overwritten/,
    );
    await writeFile(join(destination, "account.json"), "tampered");
    await assert.rejects(verifyBackup(destination), /checksum/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("production lock prevents a second writer and blocks online filesystem backups", async () => {
  const dir = await mkdtemp(join(tmpdir(), "agentibe-lock-"));
  try {
    const release = acquireProductionLock(join(dir, "agentibe.pid"));
    assert.throws(
      () => acquireProductionLock(join(dir, "agentibe.pid")),
      /Another Agentibe writer/,
    );
    await assert.rejects(
      createBackup(dir, dir + "-backup", { stopped: true }),
      /running/,
    );
    release();
    const again = acquireProductionLock(join(dir, "agentibe.pid"));
    again();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("readiness never exposes secrets or treats configuration as production certification", async () => {
  const auth = new SupplierAuth({ file: ":memory:" });
  try {
    const config = {
        read: () => ({
          row: null,
          data: null,
          secret: { clientSecret: "secret-fixture" },
        }),
        mailStatus: () => ({ outboundEnabled: false, inboundEnabled: false }),
      },
      ops = {
        configuration: config,
        suppliers: auth,
        collection: { enabled: false, providers: {} },
        push: { enabled: false, configured: false },
      };
    const report = await productionReadiness(ops, {
      env: {},
      keyProvider: async () => {
        throw Error("key absent");
      },
    });
    assert.equal(report.productionCertified, false);
    assert.equal(report.configurationReady, false);
    assert.ok(
      report.checks.some((c) => c.id === "storage" && c.status === "limited"),
    );
    assert.ok(
      report.checks.some(
        (c) => c.id === "releases" && c.status === "development_required",
      ),
    );
    assert.ok(!JSON.stringify(report).includes("secret-fixture"));
  } finally {
    auth.close();
  }
});

test('connector source inventory is stable across Git LF and Windows CRLF without ignoring content changes',()=>{assert.equal(sourceDigest(Buffer.from('one\ntwo\n')),sourceDigest(Buffer.from('one\r\ntwo\r\n')));assert.notEqual(sourceDigest(Buffer.from('one\ntwo\n')),sourceDigest(Buffer.from('one\nchanged\n')));});
