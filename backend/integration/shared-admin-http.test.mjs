import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID,randomBytes} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
const keyRing={current:'http-admin-fixture',keys:{'http-admin-fixture':randomBytes(32)}},password='private-administrator-password-long-enough',publicOrigin='https://agentibe.example';
async function fixture(){const services=await createSharedServices({store,keyRing,publicOrigin,pushEnv:{}}),email=randomUUID()+'@example.com',user=await services.administrators.create(email,password),server=createPreviewServer(services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 const request=(path,{cookie='',input,originHeader=publicOrigin,forwarded=true}={})=>fetch(origin+path,{method:input?'POST':'GET',headers:{...(forwarded?{'X-Forwarded-Host':'agentibe.example'}:{}),...(cookie?{Cookie:cookie}:{}),...(input?{Origin:originHeader,'Content-Type':'application/json'}:{})},...(input?{body:JSON.stringify(input)}:{})});
 return {services,email,user,request,close:()=>new Promise(resolve=>server.close(resolve))};}
const cookie=(response,name)=>response.headers.getSetCookie().find(v=>v.startsWith(name+'=')).split(';')[0];
async function signIn(f){const response=await f.request('/api/admin/login',{input:{email:f.email,password}});assert.equal(response.status,200);assert.deepEqual(await response.json(),{next:'enroll'});const challenge=cookie(response,'agentibe_admin_challenge'),setup=await f.request('/api/admin/auth/challenge',{cookie:challenge}),state=await setup.json(),code=f.services.administrators.totp(f.user,state.secret).generate({timestamp:await f.services.administrators.now()}),complete=await f.request('/api/admin/auth/enroll',{cookie:challenge,input:{code}});assert.equal(complete.status,200);return {response:complete,state:await complete.json(),cookie:cookie(complete,'agentibe_admin_session')};}
test('HTTP admin enrollment uses Secure HttpOnly cookies and never returns a bearer session in JSON',async()=>{
 const f=await fixture();try{const signed=await signIn(f);assert.ok(signed.response.headers.getSetCookie().every(v=>v.includes('HttpOnly')&&v.includes('Secure')&&v.includes('SameSite=Strict')));assert.equal(signed.state.token,undefined);assert.equal(signed.state.recoveryCodes.length,10);
 assert.equal((await f.request('/api/admin/activity',{cookie:signed.cookie,input:{}})).status,200);const operators=await f.request('/api/admin/operators',{cookie:signed.cookie});assert.equal(operators.status,200);assert.ok(!(await operators.text()).includes('passwordHash'));
 const session=await f.request('/api/admin/session',{cookie:signed.cookie});assert.equal((await session.json()).user.id,f.user.id);const security=await f.request('/api/admin/security',{cookie:signed.cookie});assert.equal((await security.json()).googleSignIn,false);assert.equal((await f.request('/api/admin/dashboard',{cookie:signed.cookie})).status,503);assert.equal((await f.request('/admin',{cookie:signed.cookie})).status,503);
 await f.request('/api/admin/logout',{cookie:signed.cookie,input:{}});assert.equal((await f.request('/api/admin/security',{cookie:signed.cookie})).status,401);
 }finally{await f.close();}
});
test('admin authentication rejects insecure/cross-origin access and role cookies cannot become admin sessions',async()=>{
 const f=await fixture();try{assert.equal((await f.request('/api/admin/login',{input:{email:f.email,password},forwarded:false})).status,403);assert.equal((await f.request('/api/admin/login',{input:{email:f.email,password},originHeader:'https://attacker.example'})).status,403);
 const buyer=await f.services.buyers.enter('signup',{email:randomUUID()+'@example.com',password},randomUUID());assert.equal((await f.request('/api/admin/session',{cookie:'agentibe_buyer_session='+buyer.token})).status,200);assert.equal((await (await f.request('/api/admin/session',{cookie:'agentibe_buyer_session='+buyer.token})).json()).user,null);
 assert.equal((await f.request('/api/admin/security',{cookie:'agentibe_admin_session='+buyer.token})).status,401);assert.equal((await f.request('/api/admin/signup',{input:{email:f.email,password}})).status,503);assert.equal((await f.request('/api/admin/auth/google',{input:{}})).status,503);
 }finally{await f.close();}
});
test('password change confirmation is required and successful recovery-code proof signs out all old sessions',async()=>{
 const f=await fixture();try{const signed=await signIn(f),input={action:'change_password',confirm:true,password,newPassword:'new-private-administrator-password',confirmPassword:'mismatch',code:signed.state.recoveryCodes[0]};
 assert.equal((await f.request('/api/admin/security',{cookie:signed.cookie,input})).status,400);input.confirmPassword=input.newPassword;const changed=await f.request('/api/admin/security',{cookie:signed.cookie,input});assert.equal(changed.status,200);assert.equal((await f.request('/api/admin/security',{cookie:signed.cookie})).status,401);
 }finally{await f.close();}
});
