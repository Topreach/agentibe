import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {SharedSupport} from '../src/shared/support.mjs';
import {registryFixture} from './registry-fixture.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),other=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
await migrateSharedSchema(store);
const keyRing={current:'support-fixture',keys:{'support-fixture':randomBytes(32)}},origin='https://agentibe.example';
const services=await createSharedServices({store,keyRing,publicOrigin:origin,pushEnv:{},adminWorkspaceEnabled:true}),support=services.support,auth=services.administrators;
const nodeTwo=new SharedSupport({store:other,adminAuth:auth,buyers:services.buyers,accounts:services.accounts});
test.after(async()=>{await store.close();await other.close();});
let owner,agent,auditor,finance,buyer,secondBuyer,supplier,secondSupplier;
async function operator(role){const password='support-admin-test-password-long',email=randomUUID()+'@example.com',user=await auth.create(email,password,role),login=await auth.login({email,password},randomUUID()),setup=await auth.enrollment(login.challengeToken);return auth.complete(login.challengeToken,auth.totp(user,setup.secret).generate({timestamp:await auth.now()}),'enroll');}
async function makeBuyer(){const signed=await services.buyers.enter('signup',{email:randomUUID()+'@example.com',password:'buyer-support-fixture-password-long'},randomUUID());return {...signed,user:await services.buyers.user(signed.user.id)};}
const open=(extra={})=>({action:'open',type:'support',subject:'Connection question',message:'Synthetic private report',requestId:randomUUID(),...extra});

test('authorised buyer directory reports confirmed introduction as pending, without granting finance access',async()=>{
 const email=randomUUID()+'@example.com';
 await services.buyers.enter('signup',{email,password:'referral-support-fixture-password',referralCode:'agency-42',referralConfirmed:true},randomUUID());
 const result=await support.directory(owner.token,'buyer',{q:email});
 assert.equal(result.items[0].accountReferral.code,'AGENCY-42');assert.equal(result.items[0].accountReferral.status,'pending_verification');
 await assert.rejects(support.directory(finance.token,'buyer',{q:email}),e=>e.status===403);
});
test.before(async()=>{owner=await operator('owner');agent=await operator('support');auditor=await operator('auditor');finance=await operator('finance');buyer=await makeBuyer();secondBuyer=await makeBuyer();supplier=await registryFixture(store);secondSupplier=await registryFixture(store);});

test('buyer reports persist across nodes, retries deduplicate and changed request bodies conflict',async()=>{
 const input=open({type:'complaint',supplierId:supplier.id}),results=await Promise.all([support.buyerAction(buyer.user,input),nodeTwo.buyerAction(buyer.user,input)]);assert.deepEqual(results[0],results[1]);
 await assert.rejects(support.buyerAction(buyer.user,{...input,message:'Changed intent'}),e=>e.status===409);
 const own=await nodeTwo.buyerPage(buyer.user);assert.equal(own.threads.filter(row=>row.id===results[0].id).length,1);assert.equal(own.threads.find(row=>row.id===results[0].id).purchaseLinked,false);
 assert.ok(!(await support.buyerPage(secondBuyer.user)).threads.some(row=>row.id===results[0].id));
 await assert.rejects(support.buyerAction(secondBuyer.user,{action:'reply',id:results[0].id,expectedRevision:'1',message:'Intrusion',requestId:randomUUID()}),e=>e.status===404);
});

test('support lists distinguish supplier tickets, buyer support and complaints, with bounded stable pages',async()=>{
 const user=await services.suppliers.user(supplier.id);await services.workspace.act(user,{action:'support_open',subject:'Supplier help',message:'Private supplier question',requestId:randomUUID()});
 for(let i=0;i<28;i++)await support.buyerAction(buyer.user,open({subject:'Paged '+i}));
 const first=await support.adminPage(agent.token,'support'),next=await nodeTwo.adminPage(agent.token,'support',{cursor:first.page.nextCursor});assert.equal(first.items.length,25);assert.equal(first.page.hasMore,true);assert.ok(!first.items.some(row=>row.type==='complaint'));assert.ok(next.items.some(row=>row.subject==='Supplier help'));assert.ok(!first.items.some(row=>next.items.some(other=>other.id===row.id&&other.tenantId===row.tenantId)));
 assert.ok((await support.adminPage(agent.token,'complaints')).items.every(row=>row.type==='complaint'));
 await assert.rejects(support.adminPage(agent.token,'support',{cursor:'1 OR true'}),e=>e.status===400);await assert.rejects(support.adminPage(agent.token,'support',{limit:1000}),e=>e.status===400);
});

test('admin replies require current revisions, preserve concurrent updates, notify once and close cases',async()=>{
 const item=await support.buyerAction(buyer.user,open()),input={action:'reply',channel:'buyer',tenantId:buyer.user.id,id:item.id,expectedRevision:item.revision,close:false,message:'Private admin answer',requestId:randomUUID()};
 const replies=await Promise.all([support.adminAction(agent.token,input),nodeTwo.adminAction(agent.token,input)]);assert.deepEqual(replies[0],replies[1]);
 const thread=(await support.buyerPage(buyer.user)).threads.find(row=>row.id===item.id);assert.equal(thread.messages.filter(row=>row.role==='admin').length,1);
 const notices=(await store.pool.query("SELECT payload FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='buyer_notification'",[buyer.user.id])).rows;assert.equal(notices.length,1);assert.ok(!JSON.stringify(notices).includes('Private admin answer'));
 await assert.rejects(support.adminAction(agent.token,{...input,requestId:randomUUID()}),e=>e.status===409);
 const competing=await Promise.allSettled([support.adminAction(agent.token,{...input,expectedRevision:thread.revision,requestId:randomUUID(),message:'Reply one'}),nodeTwo.adminAction(agent.token,{...input,expectedRevision:thread.revision,requestId:randomUUID(),message:'Reply two'})]);assert.equal(competing.filter(row=>row.status==='fulfilled').length,1);
 const current=(await support.buyerPage(buyer.user)).threads.find(row=>row.id===item.id);await support.adminAction(agent.token,{...input,expectedRevision:current.revision,close:true,requestId:randomUUID()});
 await assert.rejects(support.buyerAction(buyer.user,{action:'reply',id:item.id,expectedRevision:String(Number(current.revision)+1),message:'After close',requestId:randomUUID()}),e=>e.status===409);
});

test('complaint queries share only written correction requests, supplier replies and resolutions complete the loop',async()=>{
 const report=await support.buyerAction(buyer.user,open({type:'complaint',supplierId:supplier.id,message:'Private buyer context never forwarded'}));
 const input={action:'query_supplier',supplierId:supplier.id,buyerId:buyer.user.id,complaintId:report.id,reason:'Please clarify your delivery policy.',requestId:randomUUID()},query=await support.adminAction(agent.token,input);
 const record=await store.get('supplier_admin_case',supplier.id,query.id);assert.ok(!JSON.stringify(record).includes('Private buyer context'));assert.equal(await store.get('supplier_admin_case',secondSupplier.id,query.id),null);
 const supplierUser=await services.suppliers.user(supplier.id);await services.workspace.act(supplierUser,{action:'case_response',caseId:query.id,message:'Policy corrected',requestId:randomUUID()});
 const page=await support.adminPage(agent.token,'queries'),row=page.items.find(row=>row.id===query.id);assert.equal(row.responses[0].message,'Policy corrected');
 const result=await support.adminAction(agent.token,{action:'resolve_query',id:query.id,tenantId:supplier.id,expectedRevision:row.revision,decision:'remediation_required',reason:'Recheck the policy next week.',confirm:true,requestId:randomUUID()});assert.equal(result.status,'closed');
 const mismatch={...input,supplierId:secondSupplier.id,requestId:randomUUID()};await assert.rejects(support.adminAction(agent.token,mismatch),e=>e.status===409);
});

test('role boundaries and audit failures cannot commit unauthorised or unaudited replies',async()=>{
 const item=await support.buyerAction(buyer.user,open()),input={action:'reply',id:item.id,tenantId:buyer.user.id,channel:'buyer',expectedRevision:item.revision,message:'No commit',close:false,requestId:randomUUID()};
 await assert.rejects(support.adminPage(finance.token,'support'),e=>e.status===403);assert.ok((await support.adminPage(auditor.token,'support')).items.length);
 await assert.rejects(support.adminAction(auditor.token,input),e=>e.status===403);await assert.rejects(support.adminAction(null,input),e=>e.status===401);
 const original=auth.audit;auth.audit=async()=>{throw Error('Injected audit failure');};try{await assert.rejects(support.adminAction(agent.token,input),/Injected/);}finally{auth.audit=original;}
 const row=await store.get('buyer_support',buyer.user.id,item.id);assert.equal(row.revision,item.revision);assert.equal(row.data.messages.length,1);
 assert.ok((await support.adminPage(owner.token,'audit')).items.some(row=>row.action==='support_reply'));await assert.rejects(support.adminPage(agent.token,'audit'),e=>e.status===403);
});

test('purchase association checks ownership and supplier identity before accepting a report',async()=>{
 const orderId='support-order-'+randomUUID();await supplier.accounts.recordPaidSale(supplier.id,{eventId:'paid-'+orderId,orderId,websiteId:supplier.siteId,referralId:'ref-'+orderId,buyerAccountId:buyer.user.id,currency:'USD',totalMinor:10000,eligibleMinor:10000,evidenceRef:'fixture-verified-payment',lines:[{productId:'chair',title:'Chair',quantity:1}]},supplier.integration);
 const choices=await support.buyerPage(buyer.user),key=choices.orders.find(row=>row.orderId===orderId).key;assert.ok(choices.suppliers.some(row=>row.id===supplier.id));
 await assert.rejects(support.buyerAction(secondBuyer.user,open({type:'complaint',orderKey:key})),e=>e.status===403);await assert.rejects(support.buyerAction(buyer.user,open({type:'complaint',orderKey:key,supplierId:secondSupplier.id})),e=>e.status===409);
 const report=await support.buyerAction(buyer.user,open({type:'complaint',orderKey:key})),row=await store.get('buyer_support',buyer.user.id,report.id);assert.equal(row.data.purchaseLinked,true);assert.equal(row.data.supplierId,supplier.id);
});

test('shared HTTP gates identities, origin, content types, methods and unsupported actions',async()=>{
 const server=createPreviewServer(services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port,proxy={'X-Forwarded-Host':'agentibe.example'},buyerHeaders={...proxy,Cookie:'agentibe_buyer_session='+buyer.token},adminHeaders={...proxy,Cookie:'agentibe_admin_session='+agent.token};
 const post=(path,input,headers)=>fetch(base+path,{method:'POST',headers:{...headers,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(input)});
 try{
  assert.equal((await fetch(base+'/api/buyer-support',{headers:proxy})).status,401);assert.equal((await fetch(base+'/api/admin/inbox?area=support',{headers:buyerHeaders})).status,401);
  assert.equal((await fetch(base+'/api/admin/inbox?area=support',{headers:adminHeaders})).status,200);assert.equal((await fetch(base+'/api/buyer-support',{headers:buyerHeaders})).status,200);
  assert.equal((await post('/api/buyer-support',open(),{...buyerHeaders,Origin:'https://evil.example','Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await fetch(base+'/api/buyer-support',{method:'POST',headers:buyerHeaders,body:'{}'})).status,415);
  assert.equal((await post('/api/admin/action',{action:'not_implemented'},adminHeaders)).status,503);assert.equal((await post('/api/buyer-support',open(),adminHeaders)).status,401);
  assert.equal((await fetch(base+'/api/buyer-support',{method:'POST',headers:{...buyerHeaders,Origin:origin,'Content-Type':'application/json'},body:'{'})).status,400);
  const savedAction=support.adminAction;support.adminAction=async()=>{throw Error('synthetic private provider detail');};try{const failed=await post('/api/admin/action',{action:'reply'},adminHeaders);assert.equal(failed.status,503);assert.ok(!(await failed.text()).includes('private provider'));}finally{support.adminAction=savedAction;}
  assert.equal((await fetch(base+'/api/buyer-support',{method:'POST',headers:{...buyerHeaders,Origin:origin,'Content-Type':'application/json'},body:'x'.repeat(17000)})).status,413);
  assert.equal((await post('/api/buyer-support',open({message:'\u754c'.repeat(3000)}),buyerHeaders)).status,200);
  const response=await post('/api/buyer-support',open(),buyerHeaders);assert.equal(response.status,200,await response.text());
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('supplier support replies reach the same company dashboard without crossing tenants',async()=>{
 const user=await services.suppliers.user(supplier.id),item=await services.workspace.act(user,{action:'support_open',subject:'Supplier reply bridge',message:'Please help with my API.',requestId:randomUUID()});
 const row=(await support.adminPage(agent.token,'support')).items.find(row=>row.id===item.id);assert.equal(row.tenantId,supplier.id);
 const input={action:'reply',id:item.id,tenantId:supplier.id,channel:'supplier',expectedRevision:row.revision,close:false,message:'Check this website connection setting.',requestId:randomUUID()};
 await assert.rejects(support.adminAction(agent.token,{...input,tenantId:secondSupplier.id}),e=>e.status===404);await support.adminAction(agent.token,input);
 const page=await services.workspace.recordPage(user,'supportTickets');assert.equal(page.items.find(row=>row.id===item.id).messages[0].role,'admin');
});
test('shared support quotas reject excess concurrent writes while allowing an idempotent retry',async()=>{
 const account=await makeBuyer(),input=open(),saved=await support.buyerAction(account.user,input),key=createHash('sha256').update('support:'+account.user.id).digest('hex');await store.pool.query('UPDATE agentibe_auth_limits SET count=119 WHERE id=$1',[key]);
 const results=await Promise.allSettled([support.buyerAction(account.user,open()),nodeTwo.buyerAction(account.user,open())]);assert.equal(results.filter(row=>row.status==='fulfilled').length,1);assert.equal(results.find(row=>row.status==='rejected').reason.status,429);assert.deepEqual(await support.buyerAction(account.user,input),saved);
});

test('a buyer can report a connected website before purchase without copying internal supplier IDs',async()=>{
 const input=open({type:'complaint',supplierWebsite:supplier.url}),report=await support.buyerAction(buyer.user,input),row=await store.get('buyer_support',buyer.user.id,report.id);assert.equal(row.data.supplierId,supplier.id);assert.equal(row.data.purchaseLinked,false);
 await assert.rejects(support.buyerAction(buyer.user,{...input,supplierId:secondSupplier.id,requestId:randomUUID()}),e=>e.status===409);
 await assert.rejects(support.buyerAction(buyer.user,open({type:'complaint',supplierWebsite:'https://unregistered.example.com'})),e=>e.status===404);
});

test('shared directories use email cursors, role boundaries and metadata-only responses',async()=>{
 const first=await support.directory(agent.token,'supplier',{limit:1}),next=await support.directory(agent.token,'supplier',{limit:1,cursor:first.page.nextCursor});assert.equal(first.items.length,1);assert.equal(first.page.hasMore,true);assert.notEqual(first.items[0].id,next.items[0].id);
 const exact=await support.directory(owner.token,'supplier',{q:(await services.suppliers.user(supplier.id)).email});assert.equal(exact.items.length,1);assert.equal(exact.items[0].id,supplier.id);assert.ok(exact.items[0].accountRevision);
 const wire=JSON.stringify(exact);for(const field of ['password_hash','passwordHash','salt','draft_token','synthetic private','fixture-search-token'])assert.ok(!wire.includes(field));
 assert.ok((await support.directory(agent.token,'buyer')).items.length);await assert.rejects(support.directory(finance.token,'buyer'),e=>e.status===403);await assert.rejects(support.directory(null,'supplier'),e=>e.status===401);await assert.rejects(support.directory(agent.token,'admin'),e=>e.status===400);
});
test('supplier restrictions require fresh MFA and revoke discovery atomically while preserving financial records',async()=>{
 const f=await registryFixture(store);await f.test();await f.publish();assert.ok((await f.registry.candidates({category:'goods',transaction:'buy',scope:'foreign',buyerCountry:'BH',supplierCountry:'NG',quantity:1,mode:'Retail',searchPhrase:'office chair'})).rows.some(row=>row.supplier_id===f.id));
 const orderId='restricted-sale-'+randomUUID();await f.accounts.recordPaidSale(f.id,{eventId:'paid-'+orderId,orderId,websiteId:f.siteId,referralId:'ref-'+orderId,buyerAccountId:buyer.user.id,currency:'USD',totalMinor:10000,eligibleMinor:10000,evidenceRef:'synthetic-verified-payment',lines:[{productId:'chair',title:'Chair',quantity:1}]},f.integration);
 const row=(await support.directory(owner.token,'supplier',{q:(await f.auth.user(f.id)).email})).items[0],input={action:'supplier_status',supplierId:f.id,expectedRevision:row.accountRevision,status:'suspended',confirm:true,reason:'Investigated synthetic complaint',requestId:randomUUID()};
 await assert.rejects(support.adminAction(agent.token,input),e=>e.status===403);await assert.rejects(support.adminAction(auditor.token,input),e=>e.status===403);
 const old=await auth.session(owner.token);await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{verifiedAt}','0'::jsonb) WHERE domain='admin_session' AND id=$1",[old.session.id]);await assert.rejects(support.adminAction(owner.token,input),e=>e.status===428);await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{verifiedAt}',to_jsonb(floor(extract(epoch FROM clock_timestamp())*1000)::bigint)) WHERE domain='admin_session' AND id=$1",[old.session.id]);
 const before=(await store.pool.query('SELECT key,data FROM agentibe_orders WHERE supplier_id=$1',[f.id])).rows,result=await support.adminAction(owner.token,input);assert.equal(result.status,'suspended');assert.deepEqual(await support.adminAction(owner.token,input),result);assert.equal((await f.accounts.account(f.id)).status,'suspended');assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_connections WHERE supplier_id=$1 AND enabled',[f.id])).rowCount,0);assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_routing WHERE connection_id=$1 AND enabled',[f.config.id])).rowCount,0);assert.deepEqual((await store.pool.query('SELECT key,data FROM agentibe_orders WHERE supplier_id=$1',[f.id])).rows,before);
 assert.equal(await f.registry.current(await f.registry.row(f.config.id)),null);assert.ok(await f.auth.user(f.id));await assert.rejects(support.adminAction(owner.token,{...input,status:'active',requestId:randomUUID()}),e=>e.status===400);
});
test('a failed audit rolls back supplier account status and routing restriction together',async()=>{
 const f=await registryFixture(store);await f.test();await f.publish();const row=(await support.directory(owner.token,'supplier',{q:(await f.auth.user(f.id)).email})).items[0],original=auth.audit;auth.audit=async()=>{throw Error('Restriction audit failure');};try{await assert.rejects(support.adminAction(owner.token,{action:'supplier_status',supplierId:f.id,expectedRevision:row.accountRevision,status:'removed',confirm:true,reason:'Synthetic decision',requestId:randomUUID()}),/Restriction audit failure/);}finally{auth.audit=original;}
 assert.equal((await f.accounts.account(f.id)).status,'active');assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_connections WHERE supplier_id=$1 AND enabled',[f.id])).rowCount,1);assert.equal((await store.pool.query('SELECT 1 FROM agentibe_supplier_routing WHERE connection_id=$1 AND enabled',[f.config.id])).rowCount,1);
});

test('administrator audit history exposes safe metadata and readable recorded identities',async()=>{const identity=await auth.session(owner.token);await store.put('admin_audit','admin','safe-audit-fixture',{actorId:identity.id,action:'configuration_saved',target:'smtp',at:new Date().toISOString(),password:'DO-NOT-EXPOSE-PRIVATE',privateMessage:'DO-NOT-EXPOSE-PRIVATE'});const result=await support.adminPage(owner.token,'audit');const row=result.items.find(item=>item.id==='safe-audit-fixture');assert.equal(row.source,'administrator');assert.equal(row.actorLabel,identity.email);assert.ok(!JSON.stringify(result).includes('DO-NOT-EXPOSE-PRIVATE'));assert.ok(!('channel' in row));});
test('supplier account audit history is independently paginated and restricted to audit roles',async()=>{await store.pool.query("INSERT INTO agentibe_account_audit(id,supplier_id,data) SELECT gen_random_uuid(),$1,jsonb_build_object('actorId','fixture-supplier','role','supplier','action','supplier_profile_updated','at',clock_timestamp(),'secret','DO-NOT-EXPOSE-PRIVATE') FROM generate_series(1,30)",[supplier.id]);const first=await support.adminPage(owner.token,'supplier_audit'),next=await support.adminPage(auditor.token,'supplier_audit',{cursor:first.page.nextCursor});assert.equal(first.items.length,25);assert.equal(first.page.hasMore,true);assert.ok(next.items.length>0);assert.ok(first.items.every(item=>item.source==='supplier_account'&&item.supplierId===supplier.id&&item.supplierName));assert.ok(!next.items.some(item=>first.items.some(previous=>previous.id===item.id)));assert.ok(!JSON.stringify(first).includes('DO-NOT-EXPOSE-PRIVATE'));await assert.rejects(support.adminPage(agent.token,'supplier_audit'),error=>error.status===403);await assert.rejects(support.adminPage(owner.token,'supplier_audit',{cursor:'1 OR TRUE'}),error=>error.status===400);});

test('business audit view excludes routine sign-in checks without deleting security history',async()=>{const actor=(await auth.session(owner.token)).id;for(const action of ['password_verified','mfa_verified','stepup_verified','configuration_saved'])await store.transaction(client=>auth.audit(client,actor,action,action==='configuration_saved'?'smtp':actor));const business=await support.adminPage(owner.token,'audit',{activity:'changes'}),security=await support.adminPage(auditor.token,'audit',{activity:'security'});assert.ok(business.items.some(row=>row.action==='configuration_saved'));assert.ok(business.items.every(row=>!['password_verified','mfa_verified','stepup_verified'].includes(row.action)));for(const action of ['password_verified','mfa_verified','stepup_verified'])assert.ok(security.items.some(row=>row.action===action));await assert.rejects(support.adminPage(owner.token,'audit',{activity:'invalid'}),error=>error.status===400);});
