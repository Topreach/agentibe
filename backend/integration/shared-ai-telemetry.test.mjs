import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';import {randomBytes,randomUUID} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';import {SharedAiTelemetry} from '../src/shared/ai-telemetry.mjs';
import {SharedRetention} from '../src/shared/retention.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';import {buyerBriefSchema} from '../src/buyer-brief.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});test.after(async()=>{await a.close();await b.close();});await migrateSharedSchema(a);
const ring={current:'fixture',keys:{fixture:randomBytes(32)}};
const brief=()=>Object.fromEntries(Object.keys(buyerBriefSchema.properties).map(key=>[key,key==='summary'?'Office chair request':key==='category'?'goods':['questions','evidence'].includes(key)?[]:null]));
const response=value=>new Response(JSON.stringify({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(value)}]}]}),{headers:{'Content-Type':'application/json'}});
function ai(){let calls=0,mode='valid';const fetchImpl=async(url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(body.store,false);if(mode==='refuse')return new Response(JSON.stringify({status:'completed',output:[{content:[{type:'refusal'}]}]}),{headers:{'Content-Type':'application/json'}});return response(mode==='inferred'?{...brief(),quantity:50}:brief());};return {options:{keyProvider:async()=>'fixture-key-not-real',fetchImpl},calls:()=>calls,set:next=>mode=next};}
async function server(store,provider){const services=await createSharedServices({store,keyRing:ring,publicOrigin:'https://agentibe.example',pushEnv:{},buyerAiOptions:provider.options}),app=createPreviewServer(services.handlerOptions);app.listen(0,'127.0.0.1');await once(app,'listening');const base='http://127.0.0.1:'+app.address().port;return {services,close:()=>new Promise(resolve=>app.close(resolve)),call:async(path,input={},headers={})=>{const res=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(input)});return {status:res.status,data:await res.json()};}};}

test('shared counters increment atomically across pools and reject unknown labels',async()=>{
 const one=new SharedAiTelemetry({store:a}),two=new SharedAiTelemetry({store:b});
 await Promise.all([...Array(8)].map(()=>one.record('brief','accepted')).concat([...Array(7)].map(()=>two.record('brief','accepted'))));
 await assert.rejects(one.record('brief','made-up'),e=>e.status===400);await assert.rejects(one.record('window','accepted'),e=>e.status===400);
 const summary=await one.summary();assert.equal(summary.totals['brief:accepted'],15);
 const row=summary.days.find(day=>day.id.endsWith(':brief:accepted'));assert.ok(row);assert.equal(row.count,15);assert.ok(row.firstAt&&row.lastAt);
});

test('the wired buyer assistant records acceptances and classified rejections only',async()=>{
 const before=await new SharedAiTelemetry({store:a}).summary();
 const provider=ai(),f=await server(a,provider);try{
  assert.equal((await f.call('/api/buyer-brief',{text:'Find office chairs'})).status,200);
  provider.set('inferred');const rejected=await f.call('/api/buyer-brief',{text:'Fifty chairs'});assert.equal(rejected.status,503,'runtime-phase contract rejections are masked as generic failures to the client');
  provider.set('refuse');assert.equal((await f.call('/api/buyer-brief',{text:'Find office chairs'})).status,503);
  assert.equal((await f.call('/api/buyer-chat',{messages:[],images:[]})).status,400);
  const summary=await f.services.aiTelemetry.summary();
  assert.equal(summary.totals['brief:accepted']-(before.totals['brief:accepted']||0),1);assert.equal(summary.totals['brief:rejected:inferred:quantity'],1);assert.equal(summary.totals['brief:refused'],1);
  assert.equal(summary.totals['conversation:accepted'],undefined,'non-contract input errors must not be counted');
 }finally{await f.close();}
});

test('rate limiting and unconfigured credentials record honest categories',async()=>{
 await a.pool.query('DELETE FROM agentibe_auth_limits');
 const provider=ai();provider.options.limits={concurrency:4,perBuyerHour:1,perAddressHour:1000,platformHour:1000};const f=await server(a,provider);try{
  assert.equal((await f.call('/api/buyer-brief',{text:'chairs'})).status,200);assert.equal((await f.call('/api/buyer-brief',{text:'chairs'})).status,429);
  const summary=await f.services.aiTelemetry.summary();assert.equal(summary.totals['brief:rate_limited'],1);
 }finally{await f.close();}
 const bad=ai();bad.options.keyProvider=async()=>{throw Object.assign(Error('Buyer AI is not configured for the shared service. Configure its existing OpenAI credential.'),{status:503});};const g=await server(b,bad);try{
  const unavailable=await g.call('/api/buyer-brief',{text:'chairs'});assert.equal(unavailable.status,503);assert.equal(unavailable.data.aiUnavailable,true,'disclosed degraded mode marks AI outages for client fallback');
  const summary=await g.services.aiTelemetry.summary();assert.equal(summary.totals['brief:ai_unavailable'],1);
 }finally{await g.close();}
});

test('counters hold metadata only and aged rows are the only retention targets',async()=>{
 const telemetry=new SharedAiTelemetry({store:a});await telemetry.record('answer','rejected:evidence');
 const rows=(await a.pool.query("SELECT id,data FROM agentibe_shared_documents WHERE domain='ai_outcome'")).rows;
 for(const row of rows){assert.match(row.id,/^\d{4}-\d{2}-\d{2}:(brief|conversation|answer|followup):[a-z_:]+$/);assert.deepEqual(Object.keys(row.data).sort(),['count','firstAt','lastAt']);}
 await a.pool.query("UPDATE agentibe_shared_documents SET updated_at=clock_timestamp()-interval '401 days' WHERE domain='ai_outcome' AND id LIKE '%:answer:%'");
 const cleanup=new SharedRetention({store:a});const preview=await cleanup.run();assert.equal(preview.counts.aiOutcomes,1);
 const applied=await cleanup.run({apply:true});assert.equal(applied.counts.aiOutcomes,1);assert.equal(applied.businessRecordsPruned,false);
 const remaining=(await a.pool.query("SELECT id FROM agentibe_shared_documents WHERE domain='ai_outcome'")).rows.map(row=>row.id);
 assert.ok(remaining.length>0);assert.ok(!remaining.some(id=>id.includes(':answer:')));
});
