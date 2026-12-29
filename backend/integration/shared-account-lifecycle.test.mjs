import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedAccountMail} from '../src/shared/account-mail.mjs';
import {SharedAccountDeletion} from '../src/shared/account-deletion.mjs';
import {SharedSupplierLifecycle} from '../src/shared/supplier-lifecycle.mjs';
import {SharedWorker} from '../src/shared/worker.mjs';
import {registryFixture} from './registry-fixture.mjs';

if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),other=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
const keyRing={current:'fixture',keys:{fixture:randomBytes(32)}},password='fixture-original-password-long',hash=v=>createHash('sha256').update(v).digest('hex');
await migrateSharedSchema(store);test.after(async()=>{await store.close();await other.close();});
async function fixture(role='buyer'){
 let supplier;
 if(role==='supplier')supplier=await registryFixture(store);
 const auth=supplier?.auth||new SharedAuth({store,role}),second=new SharedAuth({store:other,role});
 const signed=supplier?await auth.issue(await auth.user(supplier.id)):await auth.enter('signup',{email:'buyer-'+randomUUID()+'@example.com',password},null,'fixture-'+randomUUID());
 const user=await auth.user(signed.user.id),messages=[],sender={send:async message=>messages.push(message)};
 const mail=new SharedAccountMail({auth,keyRing,publicOrigin:'https://agentibe.example',sender,enabled:true}),mail2=new SharedAccountMail({auth:second,keyRing,publicOrigin:'https://agentibe.example',sender,enabled:true});
 const deletion=new SharedAccountDeletion({store,buyers:role==='buyer'?auth:null,suppliers:role==='supplier'?auth:null,buyerMail:mail,supplierMail:mail,lifecycle:supplier?new SharedSupplierLifecycle({store,auth,accounts:supplier.accounts}):null,publicOrigin:'https://agentibe.example'});
 const worker=new SharedWorker({store:other,handlers:{[role+'_account_mail']:mail2.handler()},concurrency:1});
 const deliver=async()=>{for(let i=0;i<10;i++){if(!(await store.pool.query("SELECT 1 FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue=$2 AND state='queued'",[user.id,role+'_account_mail'])).rowCount)return;await worker.once();}throw Error('Mail did not drain.');};
 return {auth,second,user,signed,messages,mail,deletion,deliver,supplier};
}
async function publish(){const old=await store.get('admin_config','platform','privacy');await store.put('admin_config','platform','privacy',{value:{published:true,operatorName:'Fixture Operator',operatorAddress:'Fixture address',jurisdiction:'Fixture jurisdiction',contactEmail:'privacy@example.com',retentionDays:365,retentionReason:'Fixture-only retained transaction and dispute evidence.'}},{revision:old?.revision||'0'});}
const token=message=>message.text.match(/#token=([a-f0-9]{64})/)[1];

test('buyer recovery queues encrypted mail and revokes all sessions after a one-use reset',async()=>{
 const f=await fixture();const known=await f.mail.requestReset({email:f.user.email},'known'),unknown=await f.mail.requestReset({email:'absent-'+randomUUID()+'@example.com'},'unknown');assert.deepEqual(known,unknown);
 const job=(await store.pool.query("SELECT payload::text FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='buyer_account_mail'",[f.user.id])).rows[0];assert.ok(!job.payload.includes(f.user.email));
 await f.deliver();assert.equal(f.messages.length,1);assert.match(f.messages[0].text,/\/buyer\/reset-password#token=/);
 const input={token:token(f.messages[0]),newPassword:'replacement-buyer-password-long',confirmPassword:'replacement-buyer-password-long'};await f.second.resetPassword(input,'fixture-reset');assert.equal(await f.auth.session(f.signed.token),null);
 await assert.rejects(f.auth.resetPassword(input,'replayed'));await assert.rejects(f.auth.enter('login',{email:f.user.email,password},null,'old-password'));
 await f.auth.enter('login',{email:f.user.email,password:input.newPassword},null,'new-password');
});

test('Google-owned buyer accounts keep Google recovery instead of silently adding a password',async()=>{
 const f=await fixture(),email='fixture-'+randomUUID()+'@gmail.com',google=await f.auth.google({email,sub:'fixture-google-'+randomUUID(),email_verified:true});
 const result=await f.mail.requestReset({email},'google-recovery');assert.match(result.message,/If this email/);
 assert.equal((await store.pool.query("SELECT 1 FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='buyer_account_mail'",[google.user.id])).rowCount,0);
 assert.equal((await store.pool.query('SELECT password_hash FROM agentibe_users WHERE id=$1',[google.user.id])).rows[0].password_hash,'');
});

test('buyer deletion requires published policy and inbox confirmation, then removes personal data',async()=>{
 const f=await fixture();await assert.rejects(f.deletion.request('buyer',f.user,'no-policy'),/retention/);await publish();
 await store.pool.query("INSERT INTO buyer_favourites(buyer_id,supplier_id,name,website) VALUES($1,'fixture-supplier','Private nickname','https://example.com')",[f.user.id]);
 await f.deletion.request('buyer',f.user,'delete');assert.ok(await f.auth.session(f.signed.token));await f.deliver();const value=token(f.messages.at(-1));
 await assert.rejects(f.deletion.confirm('buyer',{token:value,confirm:true,confirmation:'NO'}));
 const result=await f.deletion.confirm('buyer',{token:value,confirm:true,confirmation:'DELETE'});assert.equal(result.deleted,true);assert.equal(await f.auth.session(f.signed.token),null);assert.equal(await f.auth.user(f.user.id),null);
 assert.equal((await store.pool.query('SELECT 1 FROM buyer_favourites WHERE buyer_id=$1',[f.user.id])).rowCount,0);
 const tombstone=(await store.pool.query('SELECT email,google_sub,registration FROM agentibe_users WHERE id=$1',[f.user.id])).rows[0];assert.match(tombstone.email,/@deleted.agentibe.invalid$/);assert.equal(tombstone.google_sub,null);
 await assert.rejects(f.deletion.confirm('buyer',{token:value,confirm:true,confirmation:'DELETE'}));
});

test('deletion tokens are role-scoped, expire, and cannot survive a password or policy change',async()=>{
 await publish();const f=await fixture();await f.deletion.request('buyer',f.user,'request');await f.deliver();const first=token(f.messages.at(-1));
 await assert.rejects(f.deletion.confirm('supplier',{token:first,confirm:true,confirmation:'DELETE'}));
 await publish();await assert.rejects(f.deletion.confirm('buyer',{token:first,confirm:true,confirmation:'DELETE'}),/Retention/);
 await f.deletion.request('buyer',f.user,'new');await f.deliver();const second=token(f.messages.at(-1));
 await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{expiresAt}',to_jsonb((clock_timestamp()-interval '1 minute')::text)) WHERE domain='account_deletion_token' AND id=$1",[hash(second)]);
 await assert.rejects(f.deletion.confirm('buyer',{token:second,confirm:true,confirmation:'DELETE'}));assert.ok(await f.auth.session(f.signed.token));
 await f.deletion.request('buyer',f.user,'password-change');await f.deliver();const third=token(f.messages.at(-1));
 await store.pool.query('UPDATE agentibe_users SET salt=$2 WHERE id=$1',[f.user.id,randomBytes(16).toString('hex')]);
 await assert.rejects(f.deletion.confirm('buyer',{token:third,confirm:true,confirmation:'DELETE'}));
});

test('supplier email-confirmed deletion reuses closure and revokes credentials and website access',async()=>{
 await publish();const f=await fixture('supplier');await f.deletion.request('supplier',f.user,'supplier-delete');await f.deliver();
 const result=await f.deletion.confirm('supplier',{token:token(f.messages.at(-1)),confirm:true,confirmation:'DELETE'});assert.equal(result.deleted,true);assert.equal(await f.auth.session(f.signed.token),null);
 assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_credentials WHERE supplier_id=$1',[f.user.id])).rowCount,0);
 assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_connections WHERE supplier_id=$1 AND enabled',[f.user.id])).rowCount,0);
 assert.equal((await store.get('supplier_lifecycle',f.user.id,'current')).data.status,'closed');assert.equal((await store.get('account_lifecycle',f.user.id,'current')).data.financialAndDisputeRecordsRetained,true);
});

test('deletion HTTP rejects cross-origin and unauthenticated requests and expires the session cookie',async()=>{
 await publish();const f=await fixture();
 const call=async(input,{origin='https://agentibe.example',cookie='agentibe_buyer_session='+f.signed.token}={})=>{
  const headers={},response={setHeader:(key,value)=>headers[key]=value};let status,result;
  await f.deletion.handle({url:'/api/account-deletion?role=buyer',method:'POST',headers:{host:'agentibe.example',origin,cookie,'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}},response,{body:async()=>input,json:(_,code,value)=>{status=code;result=value;}});
  return {status,result,headers};
 };
 assert.equal((await call({action:'request',confirm:true},{origin:'https://untrusted.example'})).status,403);
 assert.equal((await call({action:'request',confirm:true},{cookie:''})).status,401);
 assert.equal((await call({action:'request',confirm:true})).status,200);await f.deliver();
 const deleted=await call({action:'confirm',token:token(f.messages.at(-1)),confirm:true,confirmation:'DELETE'});
 assert.equal(deleted.status,200);assert.equal(deleted.result.deleted,true);assert.match(deleted.headers['Set-Cookie'],/Max-Age=0/);
});
