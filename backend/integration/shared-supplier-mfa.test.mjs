import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {TOTP,Secret} from 'otpauth';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedAccountMail} from '../src/shared/account-mail.mjs';
import {SharedSupplierMfa} from '../src/shared/supplier-mfa.mjs';
import {SharedWorker} from '../src/shared/worker.mjs';
import {SharedSupplierHttp} from '../src/shared/supplier-http.mjs';
import {SharedMobileAccess} from '../src/shared/mobile-access.mjs';
import {SharedConnectorBridge} from '../src/shared/connector-bridge.mjs';
import {SharedAccountDeletion} from '../src/shared/account-deletion.mjs';
import {SharedSupplierLifecycle} from '../src/shared/supplier-lifecycle.mjs';
import {registryFixture} from './registry-fixture.mjs';

if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL is required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),other=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),ring={current:'fixture',keys:{fixture:randomBytes(32)}},password='registry-fixture-password-long-enough',hash=value=>createHash('sha256').update(value).digest('hex');
await migrateSharedSchema(store);test.after(async()=>{await store.close();await other.close();});
const code=(secret,timestamp=Date.now())=>new TOTP({algorithm:'SHA1',digits:6,period:30,secret:Secret.fromBase32(secret)}).generate({timestamp});
async function fixture({verified=true}={}){
 const base=await registryFixture(store,{verified}),auth=base.auth,auth2=new SharedAuth({store:other,role:'supplier'}),user=await auth.user(base.id),signed=await auth.issue(user),messages=[],sender={send:async message=>messages.push(message)};
 const mail=new SharedAccountMail({auth,keyRing:ring,publicOrigin:'https://agentibe.example',sender,enabled:true}),mail2=new SharedAccountMail({auth:auth2,keyRing:ring,publicOrigin:'https://agentibe.example',sender,enabled:true});
 const mfa=new SharedSupplierMfa({auth,keyRing:ring,mail}),mfa2=new SharedSupplierMfa({auth:auth2,keyRing:ring,mail:mail2}),worker=new SharedWorker({store:other,handlers:{supplier_account_mail:mail2.handler()},concurrency:1});
 const deliver=async()=>{for(let i=0;i<20;i++){if(!(await store.pool.query("SELECT 1 FROM agentibe_shared_jobs WHERE queue='supplier_account_mail' AND tenant_id=$1 AND state='queued'",[user.id])).rowCount)return;await worker.once();}throw Error('Fixture mail did not drain.');};
 return {...base,user,signed,auth2,mail,mfa,mfa2,messages,deliver};
}
async function enroll(f,method='totp'){
 const setup=await f.mfa.begin(f.user,f.signed.token,{password,method});let value;
 if(method==='totp')value=code(setup.secret,await f.mfa.now());else{await f.deliver();value=f.messages.filter(message=>message.to===f.user.email).at(-1).text.match(/code is: (\d{6})/)[1];}
 const enabled=await f.mfa2.enable(f.user,f.signed.token,{enrollmentToken:setup.enrollmentToken,code:value});return {setup,enabled,value};
}

test('optional supplier TOTP enrollment needs password and proof, encrypts its seed and revokes previous sessions',async()=>{
 const f=await fixture();assert.equal((await f.mfa.status(f.user)).enabled,false);const old=await f.auth2.issue(f.user);
 await assert.rejects(f.mfa.begin(f.user,f.signed.token,{password:'incorrect-password',method:'totp'}));
 const {setup,enabled}=await enroll(f);assert.equal(enabled.enabled,true);assert.equal(enabled.recoveryCodes.length,10);assert.equal(await f.auth.session(old.token),null);assert.equal(await f.auth.session(f.signed.token),null);assert.ok(await f.auth2.session(enabled.token));
 const record=JSON.stringify((await f.mfa.factor(f.user.id)).data);assert.ok(!record.includes(setup.secret));for(const value of enabled.recoveryCodes)assert.ok(!record.includes(value.replaceAll('-','')));
 assert.equal((await f.mfa2.status(f.user)).method,'totp');await assert.rejects(f.auth2.issue(f.user),error=>error.status===428);
});

test('password alone cannot issue a supplier session; authenticator counters and recovery codes are single-use across pools',async()=>{
 const f=await fixture(),{setup,enabled,value}=await enroll(f),pending=await f.auth2.enter('login',{email:f.user.email,password},null,'first-login');assert.equal(pending.requiresTwoFactor,true);assert.equal(pending.token,undefined);
 await assert.rejects(f.mfa.complete(pending.challengeToken,value,'replay-counter'));
 const verified=await f.mfa2.complete(pending.challengeToken,code(setup.secret,await f.mfa.now()+30000),'fresh-counter');assert.ok(await f.auth.session(verified.token));await assert.rejects(f.mfa.complete(pending.challengeToken,enabled.recoveryCodes[0]));
 const one=await f.auth.enter('login',{email:f.user.email,password},null,'recovery-one'),two=await f.auth2.enter('login',{email:f.user.email,password},null,'recovery-two');
 const results=await Promise.allSettled([f.mfa.complete(one.challengeToken,enabled.recoveryCodes[0],'recovery-race-a'),f.mfa2.complete(two.challengeToken,enabled.recoveryCodes[0],'recovery-race-b')]);assert.equal(results.filter(result=>result.status==='fulfilled').length,1);assert.equal((await f.mfa.status(f.user)).recoveryCodesRemaining,9);
});

test('expired challenges, exhausted guesses and password changes cannot authorize a supplier login',async()=>{
 const f=await fixture();await enroll(f);const first=await f.auth.enter('login',{email:f.user.email,password},null,'expiry');
 await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{expiresAt}',to_jsonb(0)) WHERE domain='supplier_mfa_challenge' AND id=$1",[hash(first.challengeToken)]);await assert.rejects(f.mfa.complete(first.challengeToken,'000000','expired'));
 const second=await f.auth.enter('login',{email:f.user.email,password},null,'guesses');for(let i=0;i<5;i++)await assert.rejects(f.mfa.complete(second.challengeToken,'invalid','guess-'+i));assert.equal((await f.mfa.pending(hash(second.challengeToken))).data.attempts,5);await assert.rejects(f.mfa.inspect(second.challengeToken));
 const third=await f.auth.enter('login',{email:f.user.email,password},null,'password-change');await f.auth.changePassword(f.user.id,password,'replacement-fixture-password-long');await assert.rejects(f.mfa.inspect(third.challengeToken));
});

test('email MFA requires a verified inbox, uses encrypted queued codes, rotates on resend and permits recovery during delivery outage',async()=>{
 const unverified=await fixture({verified:false});await assert.rejects(unverified.mfa.begin(unverified.user,unverified.signed.token,{password,method:'email'}),/Verify/);
 const f=await fixture(),{enabled}=await enroll(f,'email'),login=await f.auth2.enter('login',{email:f.user.email,password},null,'email-login');await f.deliver();const old=f.messages.at(-1).text.match(/code is: (\d{6})/)[1];
 await f.mfa.resend(login.challengeToken,'email-resend');await f.deliver();const fresh=f.messages.at(-1).text.match(/code is: (\d{6})/)[1];assert.notEqual(old,fresh);await assert.rejects(f.mfa.complete(login.challengeToken,old,'old-email-code'));const signed=await f.mfa2.complete(login.challengeToken,fresh,'fresh-email-code');assert.ok(await f.auth.session(signed.token));
 f.mail.enabled=false;const outage=await f.auth.enter('login',{email:f.user.email,password},null,'mail-outage');assert.equal(outage.emailQueued,false);const recovered=await f.mfa.complete(outage.challengeToken,enabled.recoveryCodes[0],'outage-recovery');assert.equal(recovered.recoveryUsed,true);
 const jobs=(await store.pool.query("SELECT payload::text FROM agentibe_shared_jobs WHERE queue='supplier_account_mail' AND tenant_id=$1",[f.user.id])).rows;assert.ok(jobs.every(row=>!row.payload.includes(f.user.email)&&!row.payload.includes('"code":')));
});

test('disabling or rotating MFA requires password plus an existing factor and invalidates prior sessions and challenges',async()=>{
 const f=await fixture(),{enabled}=await enroll(f),pending=await f.auth.enter('login',{email:f.user.email,password},null,'pending-before-change');
 await assert.rejects(f.mfa.manage(f.user,enabled.token,{action:'disable',password,code:'invalid'}));
 const rotated=await f.mfa.manage(f.user,enabled.token,{action:'rotate_recovery',password,code:enabled.recoveryCodes[0]});assert.equal(rotated.recoveryCodes.length,10);assert.equal(await f.auth.session(enabled.token),null);await assert.rejects(f.mfa.inspect(pending.challengeToken));
 await assert.rejects(f.mfa.manage(f.user,rotated.token,{action:'disable',password,code:enabled.recoveryCodes[1]}));
 const disabled=await f.mfa2.manage(f.user,rotated.token,{action:'disable',password,code:rotated.recoveryCodes[0]});assert.equal(disabled.enabled,false);assert.equal((await f.mfa.status(f.user)).enabled,false);assert.ok((await f.auth.enter('login',{email:f.user.email,password},null,'after-disable')).token);
});

test('HTTP holds supplier cookies until second-factor proof and prevents unauthenticated security changes',async()=>{
 const f=await fixture(),{enabled}=await enroll(f),http=new SharedSupplierHttp({auth:f.auth,drafts:f.drafts,enquiries:{},quotations:{},accountMail:f.mail,secondFactor:f.mfa});
 const call=async(path,input,{cookie='',origin='http://localhost'}={})=>{let status,data,headers;await http.handle({url:path,method:'POST',headers:{host:'localhost',origin,cookie,'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}},{},{body:async()=>input,json:(_,code,value,extra)=>{status=code;data=value;headers=extra;}});return {status,data,headers};};
 assert.equal((await call('/api/supplier-login',{email:f.user.email,password})).status,428);
 const login=await call('/api/supplier-login',{email:f.user.email,password,supportsTwoFactor:true});assert.equal(login.status,200);assert.equal(login.data.requiresTwoFactor,true);assert.equal(login.data.user,undefined);const cookies=login.headers['Set-Cookie'];assert.ok(cookies.some(value=>value.startsWith('agentibe_supplier_session=;')));const challenge=cookies.find(value=>value.startsWith('agentibe_supplier_mfa=')).split(';')[0];assert.match(cookies.find(value=>value.startsWith('agentibe_supplier_mfa=')),/HttpOnly/);
 assert.equal((await call('/api/supplier-security',{action:'disable',password,code:enabled.recoveryCodes[0]})).status,401);assert.equal((await call('/api/supplier-two-factor',{code:enabled.recoveryCodes[0]},{cookie:challenge,origin:'https://untrusted.example'})).status,403);
 const complete=await call('/api/supplier-two-factor',{code:enabled.recoveryCodes[0]},{cookie:challenge});assert.equal(complete.status,200);assert.equal(complete.data.user.id,f.user.id);assert.ok(complete.headers['Set-Cookie'].some(value=>value.startsWith('agentibe_supplier_session=')&&!value.startsWith('agentibe_supplier_session=;')));
});

test('email management codes are session-bound, action-bound and cannot be used to sign in',async()=>{
 const f=await fixture(),{enabled}=await enroll(f,'email');
 const request=await f.mfa.beginManage(f.user,enabled.token,{password,change:'disable'});await f.deliver();const value=f.messages.at(-1).text.match(/code is: (\d{6})/)[1];
 await assert.rejects(f.mfa.complete(request.managementToken,value));
 await assert.rejects(f.mfa.manage(f.user,enabled.token,{action:'rotate_recovery',password,code:value,managementToken:request.managementToken}),/action changed/);
 const disabled=await f.mfa2.manage(f.user,enabled.token,{action:'disable',password,code:value,managementToken:request.managementToken});assert.equal(disabled.enabled,false);
});

test('mobile exchange delegates only an active verified session and old approvals cannot survive enabling MFA',async()=>{
 const f=await fixture(),mobile=new SharedMobileAccess({store,buyers:null,suppliers:f.auth}),old=await mobile.start('supplier','old-mobile');await mobile.approve(old.code,'supplier',f.signed.token);
 const {enabled}=await enroll(f);await assert.rejects(mobile.exchange(old));const next=await mobile.start('supplier','new-mobile');await mobile.approve(next.code,'supplier',enabled.token);const exchanged=await mobile.exchange(next);assert.ok(await f.auth.session(exchanged.token));await assert.rejects(mobile.exchange(next));
});

test('terminal login requires the same second factor and security changes invalidate pending setup tokens',async()=>{
 const f=await fixture(),{enabled}=await enroll(f),bridge=new SharedConnectorBridge({store,auth:f.auth,drafts:f.drafts,accounts:f.accounts,credentials:f.credentials,workspace:{},registry:f.registry,publicOrigin:'https://agentibe.example'});
 const call=async(path,input)=>{let status,data;await bridge.handle({url:path,method:'POST',headers:{host:'agentibe.example','content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'}},{},{body:async()=>input,json:(_,code,result)=>{status=code;data=result;}});return {status,data};};
 assert.equal((await call('/v1/cli/login',{email:f.user.email,password})).status,428);
 const pending=await call('/v1/cli/login',{email:f.user.email,password,supportsTwoFactor:true});assert.equal(pending.status,200);assert.equal(pending.data.requiresTwoFactor,true);assert.equal(pending.data.setupToken,undefined);
 const verified=await call('/v1/cli/two-factor',{challengeToken:pending.data.challengeToken,code:enabled.recoveryCodes[0]});assert.equal(verified.status,200);assert.ok(verified.data.setupToken);assert.equal((await bridge.cliUser(verified.data.setupToken)).user.id,f.user.id);
 await f.mfa.manage(f.user,enabled.token,{action:'rotate_recovery',password,code:enabled.recoveryCodes[1]});await assert.rejects(bridge.cliUser(verified.data.setupToken));
});

test('email password reset never removes an enabled authenticator or bypasses its recovery-code requirement',async()=>{
 const f=await fixture(),{enabled}=await enroll(f),old=await f.auth.enter('login',{email:f.user.email,password},null,'before-reset');
 const reset=await f.auth.createPasswordReset(f.user.id),replacement='fixture-replacement-password-long';await f.auth2.resetPassword({token:reset.token,newPassword:replacement,confirmPassword:replacement},'fixture-reset');
 assert.equal((await f.mfa.status(f.user)).enabled,true);await assert.rejects(f.mfa.inspect(old.challengeToken));
 const login=await f.auth.enter('login',{email:f.user.email,password:replacement},null,'after-reset');assert.equal(login.requiresTwoFactor,true);assert.equal(login.token,undefined);assert.equal((await f.mfa2.complete(login.challengeToken,enabled.recoveryCodes[0],'reset-recovery')).recoveryUsed,true);
});

test('confirmed account deletion removes factor secrets and pending MFA challenges',async()=>{
 const f=await fixture();await enroll(f);await f.auth.enter('login',{email:f.user.email,password},null,'before-account-deletion');
 const existing=await store.get('admin_config','platform','privacy');await store.put('admin_config','platform','privacy',{value:{published:true,operatorName:'Fixture Operator',operatorAddress:'Fixture Address',jurisdiction:'Fixture Jurisdiction',contactEmail:'privacy@example.com',retentionDays:365,retentionReason:'Synthetic transaction and dispute evidence.'}},{revision:existing?.revision||'0'});
 const lifecycle=new SharedSupplierLifecycle({store,auth:f.auth,accounts:f.accounts}),deletion=new SharedAccountDeletion({store,buyers:null,suppliers:f.auth,buyerMail:null,supplierMail:f.mail,lifecycle,publicOrigin:'https://agentibe.example'});
 await deletion.request('supplier',f.user,'fixture-delete');await f.deliver();const token=f.messages.filter(message=>message.to===f.user.email).at(-1).text.match(/#token=([a-f0-9]{64})/)[1];await deletion.confirm('supplier',{token,confirm:true,confirmation:'DELETE'});
 assert.equal(await f.mfa.factor(f.user.id),null);assert.equal((await store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_mfa_owner' AND tenant_id=$1",[f.user.id])).rowCount,0);assert.equal((await store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_mfa_challenge' AND data->>'userId'=$1",[f.user.id])).rowCount,0);
});
