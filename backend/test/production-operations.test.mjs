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

test('restoring admin data revokes historical access without deleting accounts, roles or factors',async()=>{const dir=await mkdtemp(join(tmpdir(),'agentibe-admin-restore-'));try{const source=join(dir,'source'),backupDir=join(dir,'backup'),restored=join(dir,'restored');await mkdir(source);const file=join(source,'admin.sqlite'),db=new DatabaseSync(file);db.exec("CREATE TABLE admin_identity(user_id TEXT,operator_role TEXT,active INTEGER,version INTEGER);INSERT INTO admin_identity VALUES('owner','owner',1,2);CREATE TABLE admin_factors(user_id TEXT,secret TEXT,last_counter INTEGER);INSERT INTO admin_factors VALUES('owner','encrypted-fixture-factor',0);");for(const name of ['buyer_sessions','admin_session_security','admin_stepup_sessions','admin_challenges','admin_password_resets','admin_recovery_codes','mobile_authorizations','mobile_access_limits','native_push_devices','native_push_outbox']){db.exec('CREATE TABLE '+name+'(value TEXT);INSERT INTO '+name+" VALUES('old-access-fixture')");}db.exec(`CREATE TABLE commission_collection_settings(id INTEGER,data TEXT);INSERT INTO commission_collection_settings VALUES(1,'{"enabled":true,"providerId":"fixture"}');CREATE TABLE commission_bills(status TEXT);INSERT INTO commission_bills VALUES('processing');CREATE TABLE admin_configuration(id TEXT,data TEXT,revision INTEGER);INSERT INTO admin_configuration VALUES('mail','{"outboundEnabled":true,"inboundEnabled":true}',1);CREATE TABLE commerce_connections(enabled INTEGER);INSERT INTO commerce_connections VALUES(1);`);db.close();await writeFile(join(source,'admin.sqlite.key'),Buffer.alloc(32,1));await createBackup(source,backupDir,{stopped:true});const result=await restoreBackup(backupDir,restored);assert.equal(result.adminAccessRevoked,true);const copy=new DatabaseSync(join(restored,'admin.sqlite'));try{assert.equal(copy.prepare('SELECT version FROM admin_identity').get().version,3);assert.equal(JSON.parse(copy.prepare('SELECT data FROM commission_collection_settings').get().data).enabled,false);assert.equal(copy.prepare('SELECT status FROM commission_bills').get().status,'reconciliation_required');assert.equal(JSON.parse(copy.prepare('SELECT data FROM admin_configuration').get().data).outboundEnabled,false);assert.equal(copy.prepare('SELECT enabled FROM commerce_connections').get().enabled,0);assert.equal(copy.prepare('SELECT secret FROM admin_factors').get().secret,'encrypted-fixture-factor');assert.ok(copy.prepare('SELECT last_counter FROM admin_factors').get().last_counter>=Math.floor(Date.now()/30000));for(const name of ['buyer_sessions','admin_session_security','admin_stepup_sessions','admin_challenges','admin_password_resets','admin_recovery_codes','mobile_authorizations','mobile_access_limits','native_push_devices','native_push_outbox'])assert.equal(copy.prepare('SELECT COUNT(*) AS n FROM '+name).get().n,0);}finally{copy.close();}assert.equal((await verifyBackup(backupDir)).files.length,2);const original=new DatabaseSync(file);assert.equal(original.prepare('SELECT COUNT(*) AS n FROM buyer_sessions').get().n,1);original.close();}finally{await rm(dir,{recursive:true,force:true});}});
