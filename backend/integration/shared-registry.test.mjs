import test from 'node:test';
import assert from 'node:assert/strict';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedRegistry} from '../src/shared/registry.mjs';
import {registryFixture,admin,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL test database required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
test.after(()=>store.close());

test('shared publication requires a matching live test, verified email and private operator approval',async()=>{
  const f=await registryFixture(store,{verified:false});
  await assert.rejects(f.publish(),e=>e.status===403);
  await store.pool.query('UPDATE agentibe_users SET email_verified=true WHERE id=$1',[f.id]);
  await assert.rejects(f.publish(),/successful known-item/);
  await assert.rejects(f.registry.runTest(f.id,f.siteId,{query:'chair',confirmReadOnly:false},f.owner),/Confirm/);
  const report=await f.test();assert.equal(report.status,'passed');assert.equal(report.report.sampleCount,1);assert.equal(report.activation,'not_activated');
  await assert.rejects(f.registry.publish(f.id,f.siteId,{evidenceRef:'fixture'},f.owner),e=>e.status===403);
  assert.equal((await f.publish()).published,true);
  const row=await f.registry.row(f.config.id);assert.ok(await f.registry.current(row));
  assert.ok(!JSON.stringify(row).includes(f.secret));
  assert.equal((await f.registry.candidates(request)).rows.some(r=>r.id===row.id),true);
  assert.equal((await f.registry.candidates({...request,scope:'local',buyerCountry:'NG',searchArea:'LAGOS'})).rows.some(r=>r.id===row.id),true);
  assert.equal((await f.registry.candidates({...request,scope:'local',buyerCountry:'NG',searchArea:'Abuja'})).rows.some(r=>r.id===row.id),false);
});

test('credential, permission and account changes immediately invalidate shared publication',async()=>{
  const f=await registryFixture(store);await f.test();await f.publish();
  const old=await f.registry.row(f.config.id);
  await f.accounts.setStatus(f.id,'suspended','Fixture operator review',admin);assert.equal(await f.registry.current(old),null);
  await f.accounts.setStatus(f.id,'active','Fixture operator reinstatement',admin);assert.ok(await f.registry.current(old));
  await f.credentials.revoke(f.id,f.siteId,f.owner,{expectedVersion:f.credential.version});assert.equal(await f.registry.current(old),null);assert.equal(await f.registry.driver(old),null);
  await assert.rejects(f.publish(),/credential/);
});

test('a newer failed test blocks publication despite an older matching successful report',async()=>{
  const f=await registryFixture(store);await f.test();await f.publish();const before=await f.registry.row(f.config.id);
  await f.expireTest();f.setMode('failed');const failed=await f.test();assert.equal(failed.status,'failed');
  await assert.rejects(f.publish(),/successful known-item/);
  const health=(await store.pool.query('SELECT state FROM agentibe_connection_health WHERE id=$1',[f.config.id])).rows[0];assert.equal(health.state,'unavailable');
  assert.equal((await f.registry.candidates(request)).rows.some(r=>r.id===f.config.id),false);
  await f.expireTest();f.setMode('success');await f.test();await f.publish();
  const current=await f.registry.row(f.config.id);assert.notEqual(current.generation,before.generation);assert.equal(await f.registry.current(before),null);assert.ok(await f.registry.current(current));
});

test('supplier connection identities cannot be reused by another company and handoff needs a verified attribution bridge',async()=>{
  const first=await registryFixture(store);await first.test();await first.publish();
  await assert.rejects(first.publish({trackingApproved:true}),e=>e.status===403);
  const second=await registryFixture(store,{connectionId:first.config.id});await second.test();
  await assert.rejects(second.publish(),e=>e.status===409);
  assert.equal((await first.registry.row(first.config.id)).supplier_id,first.id);
});

test('an old-generation health observation cannot pause a republished connection',async()=>{
  const f=await registryFixture(store);await f.test();await f.publish();const old=await f.registry.row(f.config.id);
  await f.publish();const latest=await f.registry.row(f.config.id);
  await f.registry.observe(old,'supplier_error',new Date());
  assert.equal((await store.pool.query('SELECT count(*)::integer AS count FROM agentibe_connection_health WHERE id=$1',[latest.id])).rows[0].count,0);
  assert.ok(await f.registry.current(latest));
});
