import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema,requireSharedSchema,SHARED_SCHEMA_VERSION} from '../src/shared/schema.mjs';
import {migrateSharedSchema as migrateV4,requireSharedSchema as requireV4} from './fixtures/schema-v4.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const root=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});test.after(()=>root.close());
async function lab(){
 const name='agentibe_test_schema_'+randomUUID().replaceAll('-','');
 if(!/^agentibe_test_schema_[a-f0-9]{32}$/.test(name))throw Error('Invalid test schema.');
 await root.pool.query('CREATE SCHEMA '+name);
 const url=new URL(process.env.AGENTIBE_TEST_PG_URL);url.searchParams.set('options','-c search_path='+name);
 const store=new SharedPostgres({connectionString:url.href}),other=new SharedPostgres({connectionString:url.href});
 return {name,store,other,url,close:async()=>{await store.close();await other.close();await root.pool.query('DROP SCHEMA '+name+' CASCADE');}};
}
test('complete shared schema is atomic, concurrent-safe and accepted by a second application pool',async()=>{
 const f=await lab();try{
  await assert.rejects(requireSharedSchema(f.store),e=>e.code==='shared_schema_required');
  const results=await Promise.all([migrateSharedSchema(f.store),migrateSharedSchema(f.other)]);assert.ok(results.every(r=>r.schemaPrepared));
  assert.equal((await requireSharedSchema(f.other)).version,SHARED_SCHEMA_VERSION);
  assert.equal((await f.store.pool.query('SELECT count(*)::integer AS n FROM agentibe_schema_migrations')).rows[0].n,1);
  await f.store.put('fixture','tenant','preserved',{value:'Keep this record.'});await migrateSharedSchema(f.other);
  assert.equal((await f.store.get('fixture','tenant','preserved')).data.value,'Keep this record.');
 }finally{await f.close();}
});

test('supplier MFA migration preserves records and prevents pre-MFA runtime startup or downgrade',async()=>{
 const f=await lab();try{
  await migrateV4(f.store);assert.equal((await requireV4(f.store)).version,4);await f.store.put('supplier_second_factor','fixture-supplier','current',{enabled:true,method:'totp',version:'fixture-version',secret:{fixture:'retained'}});
  await assert.rejects(requireSharedSchema(f.store),error=>error.code==='shared_schema_required');
  await migrateSharedSchema(f.other);assert.equal((await requireSharedSchema(f.store)).version,SHARED_SCHEMA_VERSION);
  assert.deepEqual((await f.store.get('supplier_second_factor','fixture-supplier','current')).data.secret,{fixture:'retained'});
  await assert.rejects(requireV4(f.store),error=>error.code==='shared_schema_required');await assert.rejects(migrateV4(f.store),error=>error.code==='shared_schema_required');
 }finally{await f.close();}
});
test('failed migration rolls back all new tables and never records a success receipt',async()=>{
 const f=await lab();try{
  const wrapped={transaction:operation=>f.store.transaction(client=>operation({query:async(sql,values)=>{if(sql.includes('CREATE TABLE IF NOT EXISTS agentibe_search_offers'))throw Error('Injected migration failure');return client.query(sql,values);}}))};
  await assert.rejects(migrateSharedSchema(wrapped),/Injected migration failure/);
  assert.equal((await f.store.pool.query("SELECT to_regclass('agentibe_schema_migrations') AS receipt,to_regclass('agentibe_users') AS users")).rows[0].receipt,null);
  assert.equal((await f.store.pool.query("SELECT to_regclass('agentibe_users') AS users")).rows[0].users,null);
 }finally{await f.close();}
});
test('a tampered receipt or missing critical table prevents startup',async()=>{
 const f=await lab();try{
  await migrateSharedSchema(f.store);
  await f.store.pool.query("UPDATE agentibe_schema_migrations SET fingerprint='different-release'");
  await assert.rejects(requireSharedSchema(f.other),e=>e.status===503);
  await assert.rejects(migrateSharedSchema(f.other),e=>e.status===503);
  await f.store.pool.query('DELETE FROM agentibe_schema_migrations');await migrateSharedSchema(f.store);
  await f.store.pool.query('DROP TABLE agentibe_mobile_authorizations');
  await assert.rejects(requireSharedSchema(f.other),e=>e.status===503);
 }finally{await f.close();}
});
test('schema command prepares registry, commerce and quotation tables without encryption configuration',async()=>{
 const f=await lab();try{
  const result=spawnSync(process.execPath,['scripts/shared-operations.mjs','schema'],{cwd:new URL('../../',import.meta.url),env:{...process.env,AGENTIBE_SHARED_DATABASE_URL:f.url.href},encoding:'utf8',timeout:30000});
  assert.equal(result.status,0,result.stderr);const receipt=JSON.parse(result.stdout.trim());assert.equal(receipt.schemaPrepared,true);assert.equal(receipt.runtimeCutover,false);
  assert.equal((await requireSharedSchema(f.other)).writable,true);assert.ok(!result.stdout.includes(f.url.href));
 }finally{await f.close();}
});

test('a retained receipt cannot hide a JSONB conversion that changes financial snapshot ordering',async()=>{
 const f=await lab();try{
  await migrateSharedSchema(f.store);await f.store.pool.query('ALTER TABLE agentibe_quotations ALTER COLUMN data TYPE jsonb USING data::jsonb');
  await assert.rejects(requireSharedSchema(f.other),e=>e.code==='shared_schema_required');await assert.rejects(migrateSharedSchema(f.other),e=>e.code==='shared_schema_required');
 }finally{await f.close();}
});

test('retained migration receipt cannot hide a missing shared configuration/auth document store',async()=>{
 const f=await lab();try{await migrateSharedSchema(f.store);await f.store.pool.query('DROP TABLE agentibe_shared_documents');await assert.rejects(requireSharedSchema(f.store),e=>e.code==='shared_schema_required');}finally{await f.close();}
});
