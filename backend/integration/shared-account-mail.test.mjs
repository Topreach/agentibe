import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedAccountMail} from '../src/shared/account-mail.mjs';
import {SharedSupplierHttp} from '../src/shared/supplier-http.mjs';
import {SharedWorker} from '../src/shared/worker.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),keyRing={current:'mail-fixture',keys:{'mail-fixture':randomBytes(32)}};
test.after(async()=>{await a.close();await b.close();});
async function fixture({enabled=true}={}){
 const f=await registryFixture(a,{verified:false}),messages=[],sender={send:async(message,options)=>{messages.push({message,options});}};
 const authB=new SharedAuth({store:b,role:'supplier'}),mailA=new SharedAccountMail({auth:f.auth,keyRing,publicOrigin:'https://agentibe.example',sender,enabled}),mailB=new SharedAccountMail({auth:authB,keyRing,publicOrigin:'https://agentibe.example',sender,enabled});await mailA.migrate();
 const servers=[{auth:f.auth,mail:mailA},{auth:authB,mail:mailB}].map(({auth,mail})=>createPreviewServer({supplierHttpService:new SharedSupplierHttp({auth,drafts:f.drafts,enquiries:{},quotations:{},accountMail:mail})}));
 for(const server of servers)server.listen(0,'127.0.0.1');await Promise.all(servers.map(server=>once(server,'listening')));
 const post=(i,path,input,cookie)=>{const origin='http://127.0.0.1:'+servers[i].address().port;return fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(input)});};
 const user=await f.auth.user(f.id),session=await f.auth.issue(user),cookie='agentibe_supplier_session='+session.token;
 const worker=new SharedWorker({store:b,handlers:{supplier_account_mail:mailB.handler()},concurrency:4});
 async function deliver(){for(let i=0;i<20;i++){const jobs=(await b.pool.query("SELECT count(*)::integer AS n FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='supplier_account_mail' AND state='queued'",[f.id])).rows[0].n;if(!jobs)return;await worker.once();}const states=(await b.pool.query("SELECT state,error_code,attempts FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='supplier_account_mail' ORDER BY sequence",[f.id])).rows;throw Error('Fixture mail jobs did not drain: '+JSON.stringify(states));}
 return {...f,user,post,cookie,mailA,mailB,messages,deliver,close:()=>Promise.all(servers.map(server=>new Promise(resolve=>server.close(resolve))))};
}
const link=message=>new URL(message.message.text.split(' ')[5]||'https://invalid.example');
const tokenFrom=entry=>new URLSearchParams(entry.message.text.match(/https:\/\/[^\s]+/)[0].split('#')[1]).get('token');
test('supplier reset HTTP queues encrypted mail, uses a fragment link and revokes sessions across servers',async()=>{
 const f=await fixture();try{
  const known=await f.post(0,'/api/supplier-forgot-password',{email:f.user.email}),unknown=await f.post(1,'/api/supplier-forgot-password',{email:'unknown-'+randomUUID()+'@example.com'});assert.equal(known.status,200);assert.deepEqual(await known.json(),await unknown.json());
  const raw=(await a.pool.query("SELECT payload::text FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='supplier_account_mail'",[f.id])).rows;assert.equal(raw.length,1);assert.ok(!raw[0].payload.includes(f.user.email));
  await f.deliver();assert.equal(f.messages.length,1);const token=tokenFrom(f.messages[0]);assert.match(token,/^[a-f0-9]{64}$/);assert.ok(!raw[0].payload.includes(token));assert.ok(f.messages[0].message.text.includes('/supplier/reset-password#token='));assert.ok(f.messages[0].options.idempotencyKey);
  const input={token,newPassword:'new-reset-password-long-enough',confirmPassword:'new-reset-password-long-enough'};
  const reset=await f.post(1,'/api/supplier-reset-password',input);assert.equal(reset.status,200);assert.equal(await f.auth.session(f.cookie.split('=')[1]),null);
  assert.equal((await f.post(0,'/api/supplier-reset-password',input)).status,400);
  assert.equal((await f.post(0,'/api/supplier-login',{email:f.user.email,password:input.newPassword})).status,200);
 }finally{await f.close();}
});
test('supplier company-email verification survives a worker restart and remains separate from website activation',async()=>{
 const f=await fixture();try{
  assert.equal((await f.post(0,'/api/supplier-email-verification',{action:'request'})).status,401);
  const requested=await f.post(0,'/api/supplier-email-verification',{action:'request'},f.cookie);assert.equal(requested.status,200);assert.ok(!(await requested.text()).includes('#token='));
  await f.deliver();assert.equal(f.messages.length,1);const token=tokenFrom(f.messages[0]);
  const verified=await f.post(1,'/api/supplier-email-verification',{action:'verify',confirm:true,token});assert.equal(verified.status,200);assert.equal((await f.auth.user(f.id)).email_verified,true);
  assert.equal((await f.post(0,'/api/supplier-email-verification',{action:'verify',confirm:true,token})).status,400);
  assert.equal((await a.pool.query('SELECT count(*)::integer AS n FROM agentibe_supplier_connections WHERE supplier_id=$1 AND enabled',[f.id])).rows[0].n,0);
 }finally{await f.close();}
});
test('disabled delivery reports unavailable and token creation rolls back if outbox scheduling fails',async()=>{
 const disabled=await fixture({enabled:false});try{assert.equal((await disabled.post(0,'/api/supplier-forgot-password',{email:disabled.user.email})).status,503);assert.equal((await a.pool.query('SELECT count(*)::integer AS n FROM agentibe_password_resets WHERE user_id=$1',[disabled.id])).rows[0].n,0);}finally{await disabled.close();}
 const f=await fixture(),original=a.enqueue;try{
  a.enqueue=async()=>{throw Error('Injected outbox failure');};await assert.rejects(f.mailA.requestReset({email:f.user.email},'fixture-rollback'),/Injected outbox/);
  assert.equal((await a.pool.query('SELECT count(*)::integer AS n FROM agentibe_password_resets WHERE user_id=$1',[f.id])).rows[0].n,0);
 }finally{a.enqueue=original;await f.close();}
});
test('superseded verification emails are suppressed and ciphertext cannot be moved between accounts',async()=>{
 const f=await fixture();try{
  await f.mailA.requestVerification(f.id,'fixture-old');await f.mailA.requestVerification(f.id,'fixture-new');
  const jobs=(await a.pool.query("SELECT request_id,payload FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='supplier_account_mail' ORDER BY sequence",[f.id])).rows;assert.equal(jobs.length,2);
  assert.throws(()=>f.mailA.open('another-account',jobs[0].request_id,jobs[0].payload.envelope),/Encrypted account email/);
  await f.deliver();assert.equal(f.messages.length,1);
  const receipts=(await a.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='account_mail_delivery' AND tenant_id=$1",[f.id])).rows;assert.equal(receipts.length,2);assert.ok(receipts.some(row=>row.data.status==='suppressed'));assert.ok(!JSON.stringify(receipts).includes(f.user.email));
 }finally{await f.close();}
});

test('verification and reset emails use configurable templates while preserving the secure link',async()=>{
 const f=await fixture();try{f.mailB.configuration={read:async id=>id==='general'?{data:{brandName:'Agentibe',supportEmail:'support@example.com'}}:{data:{subject:'Custom {{brand_name}} account message',body:'Please continue. Link expires in {{expires_minutes}} minutes.'}}};await f.mailA.requestVerification(f.id,'custom-verification');await f.deliver();assert.equal(f.messages[0].message.subject,'Custom Agentibe account message');assert.match(f.messages[0].message.text,/expires in 30 minutes/);assert.match(f.messages[0].message.text,/\/supplier\/verify-email#token=[a-f0-9]{64}/);await f.mailA.requestReset({email:f.user.email},'custom-reset');await f.deliver();assert.match(f.messages.at(-1).message.text,/\/supplier\/reset-password#token=[a-f0-9]{64}/);}finally{await f.close();}
});
