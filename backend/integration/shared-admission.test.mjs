import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedAdmission} from '../src/shared/admission.mjs';
import {SharedCommerce} from '../src/shared/commerce.mjs';
import {SharedCredentials} from '../src/shared/credentials.mjs';
import {registryFixture,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),one=new SharedAdmission({store:a}),two=new SharedAdmission({store:b});
await one.migrate();test.after(async()=>{await a.close();await b.close();});
const scope=()=> 'fixture:'+randomUUID();
async function fixture(){const f=await registryFixture(a);await f.test();await f.publish();const runtime=new SharedCommerce({registry:f.registry});await runtime.migrate();return {...f,runtime,searchOwner:randomBytes(32).toString('hex')};}
test('capacity cannot be exceeded across pools and old releases cannot delete replacement leases',async()=>{
 const name=scope(),leases=(await Promise.all(Array.from({length:12},(_,i)=>(i%2?one:two).acquire(name,2)))).filter(Boolean);assert.equal(leases.length,2);
 while(leases.length<2){const next=await one.acquire(name,2);if(next)leases.push(next);}
 assert.equal(await two.acquire(name,2),null);
 await one.release(leases[0]);const replacement=await two.acquire(name,2);assert.ok(replacement);await one.release(leases[0]);assert.equal(await one.assert(replacement),true);
 await Promise.all([one.release(leases[1]),two.release(replacement)]);
});
test('expired leases are reclaimed and inconsistent node limits fail closed',async()=>{
 const name=scope(),old=await one.acquire(name,1,{leaseMs:100});assert.ok(old);await delay(150);
 await assert.rejects(one.assert(old),e=>e.code==='admission_lost');const fresh=await two.acquire(name,1);assert.ok(fresh);await one.release(old);assert.equal(await two.assert(fresh),true);
 await assert.rejects(one.acquire(name,2),e=>e.status===503);await two.release(fresh);
});
test('shared global search pressure rejects before calling a supplier',async()=>{
 const f=await fixture(),leases=[];
 try{
  for(let i=0;i<32;i++){const lease=await one.acquire('buyer-search',32);assert.ok(lease);leases.push(lease);}
  const before=f.calls.length;await assert.rejects(f.runtime.search(request,f.searchOwner),e=>e.status===429);assert.equal(f.calls.length,before);assert.equal(f.runtime.activeSearches,0);
 }finally{await Promise.all(leases.map(lease=>one.release(lease)));}
});
test('supplier search pressure is reported separately and does not mark a healthy API as broken',async()=>{
 const f=await fixture(),name='supplier-search:'+f.id,leases=[await one.acquire(name,2),await two.acquire(name,2)];assert.ok(leases.every(Boolean));
 try{
  const before=f.calls.length,result=await f.runtime.search(request,f.searchOwner);assert.equal(result.attempts[0].status,'capacity_limited');assert.equal(result.registry.capacityLimited,1);assert.equal(f.calls.length,before);
  const health=(await a.pool.query('SELECT state FROM agentibe_connection_health WHERE id=$1',[f.config.id])).rows[0];assert.notEqual(health?.state,'unavailable');
 }finally{await Promise.all(leases.map(lease=>one.release(lease)));}
 assert.equal((await f.runtime.search(request,f.searchOwner)).comparisons.length,1);
});
test('an expired global search lease cannot publish offers even after a valid supplier response',async()=>{
 const f=await fixture(),original=f.runtime.admission.assert.bind(f.runtime.admission);
 f.runtime.admission.assert=async(lease,options={})=>{if(options.lock)await a.pool.query("UPDATE agentibe_capacity_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE token=$1",[lease.token]);return original(lease,options);};
 await assert.rejects(f.runtime.search(request,f.searchOwner),e=>e.code==='admission_lost');
 assert.equal((await a.pool.query('SELECT count(*)::integer AS n FROM agentibe_search_offers WHERE owner=$1',[f.searchOwner])).rows[0].n,0);
});
test('twelve-way live search returns nine responsive suppliers while isolating three timeouts',async()=>{
 const fixtures=[];for(let i=0;i<12;i++){const f=await registryFixture(a);await f.test();await f.publish();fixtures.push(f);}
 const registry=fixtures[0].registry,upstreams=new Map(fixtures.map(f=>[new URL(f.url).hostname,f.registry.http])),stalls=new Set(fixtures.slice(0,3).map(f=>new URL(f.url).hostname));
 registry.credentials=new SharedCredentials({store:a,keyRing:{current:fixtures[0].keyRing.current,keys:Object.assign({},...fixtures.map(f=>f.keyRing.keys))}});
 registry.http=async(url,options)=>{const host=new URL(url).hostname;if(stalls.has(host))return new Promise((_,reject)=>{if(options.signal?.aborted){reject(Error('aborted'));return;}options.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true});});return upstreams.get(host)(url,options);};
 // Isolate this test's metadata candidates from earlier retained fixtures.
 registry.candidates=async()=>({rows:(await a.pool.query('SELECT * FROM agentibe_supplier_connections WHERE id=ANY($1::text[]) ORDER BY id',[fixtures.map(f=>f.config.id)])).rows,groups:{mode:'fixture_groups',ids:['office_chairs']}});
 const runtime=new SharedCommerce({registry});await runtime.migrate();const started=performance.now(),result=await runtime.search(request,randomBytes(32).toString('hex'));
 assert.equal(result.registry.selected,12);assert.equal(result.attempts.filter(row=>row.status==='success').length,9);assert.equal(result.attempts.filter(row=>row.status==='timeout').length,3);assert.equal(result.status,'partial');assert.ok(performance.now()-started<7000);
 assert.equal(result.comparisons.reduce((sum,bucket)=>sum+bucket.offers.length,0),9);
});

test('repeated simultaneous bursts fill independent slots without stale-snapshot conflicts',async()=>{
 const name=scope();
 for(let round=0;round<12;round++){
  const leases=(await Promise.all(Array.from({length:16},(_,i)=>(i%2?one:two).acquire(name,4)))).filter(Boolean);
  assert.equal(leases.length,4);assert.equal(new Set(leases.map(row=>row.token)).size,4);await Promise.all(leases.map(row=>one.release(row)));
 }
});
