import test from 'node:test';import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';import {setTimeout as delay} from 'node:timers/promises';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedCommerce} from '../src/shared/commerce.mjs';
import {SharedCredentials} from '../src/shared/credentials.mjs';
import {SharedAdmission} from '../src/shared/admission.mjs';
import {registryFixture,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});test.after(()=>store.close());

test('one hundred independently approved suppliers are searched through real adapters and only twelve owned offers are stored',async context=>{
 const fixtures=[],ring={current:null,keys:{}},handlers=new Map();
 for(let i=0;i<100;i++){
  const fixture=await registryFixture(store);await fixture.test();await fixture.publish();fixture.setAmount(100-i);fixtures.push(fixture);handlers.set(fixture.url,fixture.registry.http);Object.assign(ring.keys,fixture.keyRing.keys);ring.current||=fixture.keyRing.current;
  if((i+1)%25===0)context.diagnostic('Prepared '+(i+1)+' independently approved synthetic suppliers.');
 }
 const base=fixtures[0],registry=base.registry;registry.credentials=new SharedCredentials({store,keyRing:ring});registry.deadlineMs=4000;
 let active=0,peak=0,calls=0;registry.http=async(target,options)=>{active++;calls++;peak=Math.max(peak,active);try{await delay(10);return await handlers.get(new URL(target).origin)(target,options);}finally{active--;}};
 const runtime=new SharedCommerce({registry});await runtime.migrate();const owner=randomBytes(32).toString('hex');
 const result=await runtime.search(request,owner),offers=result.comparisons.flatMap(g=>g.offers);
 assert.equal(result.registry.selected,100);assert.equal(result.registry.maximumConnections,100);assert.equal(result.searchCoverage.attemptedConnections,100);assert.equal(calls,100);assert(peak<=8);assert.equal(result.selection.candidateOffers,100);assert.equal(result.selection.shownSuppliers,12);assert.equal(offers.length,12);assert.deepEqual(offers.map(o=>o.price.amount),Array.from({length:12},(_,i)=>i+1));
 assert.equal(Number((await store.pool.query('SELECT count(*) FROM agentibe_search_offers WHERE owner=$1',[owner])).rows[0].count),12);for(const offer of offers){assert.equal((await runtime.offer(offer.offerToken,owner)).offer.id,offer.id);await assert.rejects(runtime.offer(offer.offerToken,randomBytes(32).toString('hex')),error=>error.status===404);}
 assert(fixtures.every(f=>!JSON.stringify(result).includes(f.secret)));assert.equal(Number((await store.pool.query("SELECT count(*) FROM agentibe_capacity_leases WHERE scope='supplier-network-search' AND token IS NOT NULL")).rows[0].count),0);
 const fifty=await runtime.search(request,randomBytes(32).toString('hex'),{maxConnections:50});assert.equal(fifty.registry.selected,50);assert.equal(fifty.searchCoverage.maximumConnections,50);assert.equal(fifty.selection.shownOffers,12);
 const admission=new SharedAdmission({store}),leases=[];const before=calls,healthBefore=Number((await store.pool.query('SELECT count(*) FROM agentibe_connection_health WHERE state=\'unavailable\'')).rows[0].count);
 try{
  for(let i=0;i<64;i++){const lease=await admission.acquire('supplier-network-search',64,{leaseMs:60000});assert(lease);leases.push(lease);}
  const busy=await runtime.search(request,randomBytes(32).toString('hex'));assert.equal(busy.registry.capacityLimited,100);assert.equal(calls,before);assert.equal(busy.selection.shownOffers,0);assert.equal(Number((await store.pool.query('SELECT count(*) FROM agentibe_connection_health WHERE state=\'unavailable\'')).rows[0].count),healthBefore);
 }finally{await Promise.all(leases.map(lease=>admission.release(lease)));}
});
