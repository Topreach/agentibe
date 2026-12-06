import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {once} from 'node:events';
import * as webpush from 'web-push';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedPush} from '../src/shared/push.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedNotifications} from '../src/shared/notifications.mjs';
import {SharedWorker} from '../src/shared/worker.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {registryFixture} from './registry-fixture.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
const vapid=webpush.generateVAPIDKeys(),env={AGENTIBE_PUSH_ENABLED:'true',AGENTIBE_VAPID_SUBJECT:'mailto:push@example.com',AGENTIBE_VAPID_PUBLIC_KEY:vapid.publicKey,AGENTIBE_VAPID_PRIVATE_KEY:vapid.privateKey},ring={current:'push-fixture',keys:{'push-fixture':randomBytes(32)}};
const hash=v=>createHash('sha256').update(v).digest('hex');
const subscription=()=>({endpoint:'https://fcm.googleapis.com/fcm/send/'+randomUUID(),keys:{p256dh:Buffer.concat([Buffer.from([4]),randomBytes(64)]).toString('base64url'),auth:randomBytes(16).toString('base64url')}});
async function fixture(){const buyers=new SharedAuth({store,role:'buyer'}),suppliers=new SharedAuth({store,role:'supplier'}),signed=await buyers.enter('signup',{email:randomUUID()+'@example.com',password:'push-test-password-long-enough'},'push-'+randomUUID()),user=await buyers.user(signed.user.id),sent=[],push=new SharedPush({store,buyers,suppliers,keyRing:ring,env,send:async(...args)=>{sent.push(args);}});return {buyers,suppliers,user,token:signed.token,sessionHash:hash(signed.token),push,sent};}
async function deliver(f){const notices=new SharedNotifications(store,{role:'buyer',onDelivery:f.push.enqueue.bind(f.push)});await notices.schedule(f.user.id,randomUUID(),{title:'Private subject',message:'Private buyer question and order details'});const worker=new SharedWorker({store,handlers:{buyer_notification:notices.handler(),web_push_delivery:f.push.handler()}});await worker.once();await worker.once();return notices;}
test('shared subscriptions are encrypted, capped, retryable and cannot silently move to another owner',async()=>{
 const f=await fixture(),other=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});
 assert.equal((await f.push.status('buyer',f.user.id)).devices,1);assert.equal((await f.push.deviceStatus('buyer',f.user.id,f.sessionHash,sub.endpoint)).enabled,true);
 const row=await store.get('push_buyer',f.user.id,hash(sub.endpoint));assert.ok(!JSON.stringify(row).includes(sub.endpoint));assert.ok(!JSON.stringify(row).includes(sub.keys.auth));
 assert.throws(()=>f.push.open('supplier',f.user.id,row.id,row.data.envelope),/Encrypted/);
 await assert.rejects(other.push.subscription('buyer',other.user.id,other.sessionHash,{confirm:true,subscription:sub}),e=>e.status===409);
 await assert.rejects(other.push.remove('buyer',other.user.id,sub.endpoint),e=>e.status===403);
 await f.push.remove('buyer',f.user.id,sub.endpoint);await other.push.subscription('buyer',other.user.id,other.sessionHash,{confirm:true,subscription:sub});
 for(let i=0;i<9;i++)await other.push.subscription('buyer',other.user.id,other.sessionHash,{confirm:true,subscription:subscription()});
 await assert.rejects(other.push.subscription('buyer',other.user.id,other.sessionHash,{confirm:true,subscription:subscription()}),e=>e.status===409);
});
test('notification and push jobs commit atomically and only generic alerts leave the backend',async()=>{
 const f=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});await deliver(f);
 assert.equal(f.sent.length,1);assert.ok(!f.sent[0][1].includes('Private'));assert.equal(JSON.parse(f.sent[0][1]).role,'buyer');assert.equal(f.sent[0][2].timeout,5000);
 const receipts=(await store.page('push_delivery',f.user.id)).items;assert.equal(receipts.length,1);assert.equal(receipts[0].data.status,'sent');
});
test('expired sessions suppress queued alerts and require explicit re-enablement',async()=>{
 const f=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});await f.buyers.logout(f.token);await deliver(f);assert.equal(f.sent.length,0);
 assert.equal((await f.push.deviceStatus('buyer',f.user.id,f.sessionHash,sub.endpoint)).enabled,false);
 await assert.rejects(f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub}),e=>e.status===401);
});
test('provider expiry removes only the matching subscription revision',async()=>{
 const f=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});f.push.send=async()=>{throw {statusCode:410};};await deliver(f);
 assert.equal((await f.push.status('buyer',f.user.id)).devices,0);assert.equal(await store.get('push_claim','system',hash(sub.endpoint)),null);
});
test('disabled configuration, unsupported endpoints and absent consent never register a device',async()=>{
 const f=await fixture(),sub=subscription(),disabled=new SharedPush({store,buyers:f.buyers,suppliers:f.suppliers,keyRing:ring,env:{}});
 assert.equal((await disabled.status('buyer',f.user.id)).enabled,false);await assert.rejects(disabled.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub}),e=>e.status===503);
 await assert.rejects(f.push.subscription('buyer',f.user.id,f.sessionHash,{subscription:sub}),/Confirm/);
 await assert.rejects(f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:{...sub,endpoint:'https://127.0.0.1/private'}}),/Unsupported/);
});
test('shared push HTTP uses the selected role session and returns configuration-required status without legacy fallback',async()=>{
 const f=await fixture(),services=await createSharedServices({store,keyRing:ring,publicOrigin:'https://agentibe.example',pushEnv:{}}),server=createPreviewServer(services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port,headers={Cookie:'agentibe_buyer_session='+f.token};
 try{const status=await fetch(origin+'/api/role-push?role=buyer',{headers});assert.equal(status.status,200);assert.equal((await status.json()).enabled,false);assert.equal((await fetch(origin+'/api/role-push?role=supplier',{headers})).status,401);assert.equal((await fetch(origin+'/api/role-push?role=admin',{headers})).status,400);assert.equal((await fetch(origin+'/api/role-push?role=buyer',{method:'POST',headers:{...headers,Origin:'https://attacker.example','Content-Type':'application/json'},body:'{}'})).status,403);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('competing nodes enforce one endpoint owner and a ten-device account cap',async()=>{
 const f=await fixture(),other=await fixture(),second=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
 try{const remote=new SharedPush({store:second,buyers:new SharedAuth({store:second,role:'buyer'}),suppliers:new SharedAuth({store:second,role:'supplier'}),keyRing:ring,env,send:async()=>{}}),sub=subscription();
 const raced=await Promise.allSettled([f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub}),remote.subscription('buyer',other.user.id,other.sessionHash,{confirm:true,subscription:sub})]);assert.equal(raced.filter(v=>v.status==='fulfilled').length,1);assert.equal(raced.filter(v=>v.status==='rejected')[0].reason.status,409);
 const fresh=await fixture(),requests=await Promise.allSettled(Array.from({length:12},(_,i)=>(i%2?remote:fresh.push).subscription('buyer',fresh.user.id,fresh.sessionHash,{confirm:true,subscription:subscription()})));assert.equal(requests.filter(v=>v.status==='fulfilled').length,10);assert.equal((await fresh.push.status('buyer',fresh.user.id)).devices,10);
 }finally{await second.close();}
});
test('failure while creating push jobs rolls back the in-app notification and job completion',async()=>{
 const f=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});
 const notices=new SharedNotifications(store,{role:'buyer',onDelivery:async(client,job)=>{await f.push.enqueue(client,job);throw Error('injected push scheduling failure');}});
 const scheduled=await notices.schedule(f.user.id,randomUUID(),{title:'Activity',message:'Private activity'}),jobs=await store.claim('rollback-push',['buyer_notification']);const job=jobs.find(v=>v.id===scheduled.id);assert.ok(job);
 await assert.rejects(store.completeTransaction(job.id,job.lease_token,(client,current)=>notices.write(client,current)),/injected/);
 assert.equal((await notices.page(f.user.id)).items.length,0);assert.equal((await store.pool.query("SELECT count(*)::int AS n FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='web_push_delivery'",[f.user.id])).rows[0].n,0);
 await store.acknowledge(job.id,job.lease_token,{testRollbackVerified:true});
});
test('an old delivery failure cannot delete a freshly re-enabled device',async()=>{
 const f=await fixture(),sub=subscription();await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});
 f.push.send=async()=>{await f.push.subscription('buyer',f.user.id,f.sessionHash,{confirm:true,subscription:sub});throw {statusCode:410};};await deliver(f);
 assert.equal((await f.push.status('buyer',f.user.id)).devices,1);assert.equal((await f.push.deviceStatus('buyer',f.user.id,f.sessionHash,sub.endpoint)).enabled,true);
});

test('Seller Bot subscriptions and notification jobs use only the supplier session and role',async()=>{
 const registered=await registryFixture(store),supplier=await registered.auth.user(registered.id),session=await registered.auth.issue(supplier),buyers=new SharedAuth({store,role:'buyer'}),sent=[];
 const push=new SharedPush({store,buyers,suppliers:registered.auth,keyRing:ring,env,send:async(...args)=>sent.push(args)}),sub=subscription();
 await assert.rejects(push.subscription('buyer',supplier.id,hash(session.token),{confirm:true,subscription:sub}),e=>e.status===401);
 await push.subscription('supplier',supplier.id,hash(session.token),{confirm:true,subscription:sub});
 const notices=new SharedNotifications(store,{onDelivery:push.enqueue.bind(push)});await notices.schedule(supplier.id,randomUUID(),{title:'New enquiry',message:'Private buyer message'});
 const worker=new SharedWorker({store,handlers:{supplier_notification:notices.handler(),web_push_delivery:push.handler()}});for(let i=0;i<5&&sent.length===0;i++)await worker.once();
 assert.equal(sent.length,1);assert.equal(JSON.parse(sent[0][1]).role,'supplier');assert.ok(!sent[0][1].includes('Private'));
});

