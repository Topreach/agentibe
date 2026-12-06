import {createPreviewServer} from '../../scripts/dev-server.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {registryFixture,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
async function child(f){
 const processChild=fork(new URL('./shared-app-child.mjs',import.meta.url),[],{env:{...process.env},execArgv:[],stdio:['ignore','pipe','pipe','ipc']});processChild.stdout.resume();processChild.stderr.resume();
 const ready=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Application fixture start timed out.')),15000);processChild.once('message',message=>{clearTimeout(timeout);message.type==='ready'?resolve(message):reject(Error('Application fixture failed.'));});processChild.once('error',reject);processChild.once('exit',code=>{clearTimeout(timeout);reject(Error('Application fixture exited before startup.'));});});
 processChild.send({type:'start',supplierOrigin:f.url,authorizationHash:createHash('sha256').update('Bearer '+f.secret).digest('hex'),keyRing:{current:f.keyRing.current,keys:Object.fromEntries(Object.entries(f.keyRing.keys).map(([kid,key])=>[kid,key.toString('base64')]))}});
 try{const {port}=await ready;return {process:processChild,origin:'http://127.0.0.1:'+port};}catch(error){processChild.kill('SIGKILL');throw error;}
}
async function stop(child){if(!child||child.process.exitCode!==null||child.process.signalCode!==null)return;const exited=once(child.process,'exit');child.process.kill('SIGTERM');const timer=setTimeout(()=>child.process.kill('SIGKILL'),3000);await exited;clearTimeout(timer);}
const post=(origin,path,input,cookie)=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(input)});
test('two separate Node application processes share buyer/supplier state and survive loss of one node',async()=>{
 const f=await registryFixture(store);await f.test();await f.publish();let first,second;
 try{
  first=await child(f);second=await child(f);
  assert.equal((await fetch(first.origin+'/health/ready')).status,200);
  const signup=await post(first.origin,'/api/buyer-signup',{email:randomUUID()+'@example.com',password:'process-fixture-password-long-enough'});assert.equal(signup.status,200);let cookie=signup.headers.getSetCookie()[0].split(';')[0];
  const searched=await post(first.origin,'/api/search',request,cookie);assert.equal(searched.status,200);cookie+='; '+searched.headers.getSetCookie()[0].split(';')[0];const offer=(await searched.json()).comparisons[0].offers[0];
  const enquiry=await post(first.origin,'/api/buyer-enquiries',{action:'create',offerToken:offer.offerToken,message:'Please confirm this chair.',requestId:randomUUID(),confirm:true},cookie);assert.equal(enquiry.status,200);const id=(await enquiry.json()).result.id;
  const supplier=await f.auth.user(f.id),login=await post(second.origin,'/api/supplier-login',{email:supplier.email,password:'registry-fixture-password-long-enough'});assert.equal(login.status,200);const supplierCookie=login.headers.getSetCookie()[0].split(';')[0];
  const inbox=await fetch(second.origin+'/api/supplier-enquiries',{headers:{Cookie:supplierCookie}});assert.equal(inbox.status,200);assert.equal((await inbox.json()).enquiries[0].id,id);
  const reply=await post(second.origin,'/api/supplier-enquiries',{action:'enquiry_reply',enquiryId:id,message:'The chair is available.',requestId:randomUUID(),confirm:true},supplierCookie);assert.equal(reply.status,200);
  const lost=once(first.process,'exit');first.process.kill('SIGKILL');await lost;
  const restored=await post(second.origin,'/api/offer-details',{offerToken:offer.offerToken},cookie);assert.equal(restored.status,200);assert.equal((await restored.json()).identity.supplierId,f.id);
  const history=await fetch(second.origin+'/api/buyer-enquiries',{headers:{Cookie:cookie}});assert.equal(history.status,200);assert.equal((await history.json()).enquiries[0].messages.at(-1).message,'The chair is available.');
  const dashboard=await fetch(second.origin+'/api/supplier-dashboard',{headers:{Cookie:supplierCookie}});assert.equal(dashboard.status,200);const workspace=await dashboard.json();assert.equal(workspace.storage,'postgres');assert.equal(workspace.enquiries[0].id,id);
  assert.equal((await fetch(second.origin+'/api/supplier-registration-terms')).status,200);
  const unsupported=await fetch(second.origin+'/api/admin/dashboard');assert.equal(unsupported.status,503);assert.equal((await unsupported.json()).code,'shared_route_unavailable');
  assert.equal((await fetch(second.origin+'/admin')).status,503);
  const denied=await fetch(second.origin+'/supplier/dashboard',{redirect:'manual'});assert.equal(denied.status,303);
  const page=await fetch(second.origin+'/supplier/dashboard',{headers:{Cookie:supplierCookie},redirect:'manual'});assert.equal(page.status,200);assert.ok((await page.text()).includes('data-role="supplier"'));
 }finally{await stop(first);await stop(second);}
});
test('shared composition creates the company account and draft claim in the supplier registration transaction',async()=>{
 const f=await registryFixture(store),services=await createSharedServices({store,keyRing:f.keyRing,publicOrigin:'https://agentibe.example'}),token=(await import('node:crypto')).randomBytes(32).toString('hex'),host=randomUUID()+'.example.com',url='https://'+host;
 const {registrationTerms}=await import('../src/supplier-registration.mjs');
 await services.drafts.save(token,{business:{name:'Atomic company',supplierCountry:'BH'},websites:[{id:'website-atomic',url,productSystem:'unknown',progress:'profile'}],expectedRevision:0});
 const input={email:'owner@'+host,password:'atomic-registration-password-long-enough',confirmPassword:'atomic-registration-password-long-enough',companyName:'Atomic company',companyWebsite:url,representativeName:'Owner',position:'Owner',businessType:'services',offerings:'Web development',country:'BH',termsAccepted:true,termsVersion:registrationTerms.version};
 const signed=await services.suppliers.enter('signup',{email:input.email,password:input.password},token,'process-fixture',[url],input);
 assert.equal((await services.accounts.account(signed.user.id)).profile.businessName,'Atomic company');assert.ok(await services.drafts.readOwned(token,signed.user.id));
 assert.equal((await services.accounts.account(signed.user.id)).status,'pending_verification');
 assert.throws(()=>createPreviewServer({...services.handlerOptions,startEmailWorker:true}),/dedicated shared workers/);
});
