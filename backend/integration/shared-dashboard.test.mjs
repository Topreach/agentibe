import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID,randomBytes} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture,request,admin} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(a);test.after(async()=>{await a.close();await b.close();});
async function fixture(){
 const f=await registryFixture(a,{tracking:true});await f.test();await f.publish({trackingApproved:true});
 const options={keyRing:f.keyRing,publicOrigin:'https://agentibe.example',http:f.registry.http,verifyAttribution:f.registry.verifyAttribution};
 const one=await createSharedServices({...options,store:a}),two=await createSharedServices({...options,store:b}),user=await one.suppliers.user(f.id),signed=await one.suppliers.issue(user),cookie='agentibe_supplier_session='+signed.token;
 const servers=[one,two].map(services=>createPreviewServer(services.handlerOptions));for(const server of servers)server.listen(0,'127.0.0.1');await Promise.all(servers.map(server=>once(server,'listening')));
 const origins=servers.map(server=>'http://127.0.0.1:'+server.address().port);
 const get=(i,query='',session=cookie)=>fetch(origins[i]+'/api/supplier-dashboard'+query,{headers:session?{Cookie:session}:{}});
 const post=(i,input,session=cookie)=>fetch(origins[i]+'/api/supplier-dashboard',{method:'POST',headers:{Origin:origins[i],'Content-Type':'application/json',...(session?{Cookie:session}:{})},body:JSON.stringify(input)});
 return {...f,one,two,user,cookie,get,post,close:()=>Promise.all(servers.map(server=>new Promise(resolve=>server.close(resolve))))};
}
async function sale(f,{websiteId=f.siteId,orderId='order-'+randomUUID(),amount=10000,buyer='buyer-'+randomUUID()}={}){
 return f.accounts.recordPaidSale(f.id,{eventId:'paid-'+orderId,orderId,websiteId,referralId:'ref-'+orderId,buyerAccountId:buyer,currency:'USD',totalMinor:amount,eligibleMinor:amount,evidenceRef:'fixture-verified-payment',lines:[{productId:'chair',title:'Chair',quantity:1}]},f.integration);
}
test('the dashboard HTTP read model matches the interface, uses shared sessions and filters before pagination',async()=>{
 const f=await fixture();try{
  assert.equal((await f.get(0,'',null)).status,401);
  const draft=await f.drafts.read(f.token),other='website-two',url='https://'+randomUUID()+'.example.com';
  await f.drafts.save(f.token,{business:draft.business,websites:[...draft.websites.map(({id,url,productSystem,progress})=>({id,url,productSystem,progress})),{id:other,url,productSystem:'unknown',progress:'profile'}],expectedRevision:draft.revision},{ownerId:f.id});
  for(let i=0;i<28;i++)await sale(f);await sale(f,{websiteId:other,amount:20000});
  const response=await f.get(0),data=await response.json();assert.equal(response.status,200,JSON.stringify(data));
  assert.equal(data.storage,'postgres');assert.equal(data.account.id,f.id);assert.equal(data.orders.length,25);assert.equal(data.collectionPages.orders.total,'29');assert.equal(data.dashboardSummary.commission[0].minor,'15000');assert.equal(data.dashboardSummary.activeOrders,29);
  assert.equal(data.connections.length,2);assert.equal(data.connections[0].test.status,'search_reachable');assert.equal(data.connections[0].live,true);assert.equal(data.settings.revision,'0');assert.ok(Array.isArray(data.growth.reports));assert.ok(Array.isArray(data.sessions));assert.ok(!JSON.stringify(data).includes(f.secret));assert.ok(!JSON.stringify(data).includes('password_hash'));
  const scoped=await f.get(1,'?enquiryWebsite='+f.siteId),page=await scoped.json();assert.equal(page.orders.length,25);assert.equal(page.collectionPages.orders.total,'28');assert.equal(page.dashboardSummary.activeOrders,28);assert.equal(page.dashboardSummary.commission[0].minor,'14000');assert.ok(page.orders.every(row=>row.websiteId===f.siteId&&row.buyerAccountId===undefined));
  const older=await f.get(0,'?enquiryWebsite='+f.siteId+'&page_orders='+page.collectionPages.orders.nextCursor),last=await older.json();assert.equal(last.orders.length,3);assert.ok(!last.orders.some(row=>page.orders.some(first=>first.key===row.key)));
  assert.equal((await f.get(0,'?enquiryWebsite=unowned')).status,403);assert.equal((await f.get(0,'?page_orders=invalid')).status,400);
 }finally{await f.close();}
});
test('support retries create one case and preserve concurrent replies without crossing companies',async()=>{
 const f=await fixture();try{
  const input={action:'support_open',requestId:randomUUID(),subject:'Connection help',message:'Please check my setup.'},responses=await Promise.all([f.post(0,input),f.post(1,input)]);assert.ok(responses.every(response=>response.status===200));const results=await Promise.all(responses.map(response=>response.json()));assert.equal(results[0].result.id,results[1].result.id);const id=results[0].result.id;
  assert.equal((await f.post(1,{...input,message:'Changed intent'})).status,409);
  const reply={action:'support_reply',ticketId:id,requestId:randomUUID(),message:'Here is more detail.'};const replies=await Promise.all([f.post(0,reply),f.post(1,reply)]);assert.ok(replies.every(response=>response.status===200));
  const view=await (await f.get(0)).json();assert.equal(view.supportTickets.length,1);assert.equal(view.supportTickets[0].messages.length,1);
  const foreign=await registryFixture(a),signed=await foreign.auth.issue(await foreign.auth.user(foreign.id)),cookie='agentibe_supplier_session='+signed.token;
  assert.equal((await f.post(1,{...reply,requestId:randomUUID()},cookie)).status,404);
  assert.equal((await (await f.get(1,'',cookie)).json()).supportTickets.length,0);
  const stored=await a.get('supplier_support',f.id,id);await a.put('supplier_support',f.id,id,{...stored.data,status:'resolved'},{revision:stored.revision});
  assert.equal((await f.post(0,{...reply,requestId:randomUUID()})).status,409);
 }finally{await f.close();}
});
test('preferences use optimistic revisions and monthly advice requires explicit consent',async()=>{
 const f=await fixture();try{
  const input={action:'settings_save',requestId:randomUUID(),inApp:true,email:false,expectedRevision:'0'},saved=await f.post(0,input);assert.equal(saved.status,200);const revision=(await saved.json()).result.revision;assert.equal(revision,'1');
  assert.equal((await f.post(1,{...input,requestId:randomUUID(),email:true})).status,409);
  assert.equal((await f.post(1,{...input,requestId:randomUUID(),expectedRevision:revision,email:true})).status,200);
  const growth={action:'growth_preferences',requestId:randomUUID(),socialProfiles:{linkedin:'https://www.linkedin.com/company/fixture'},monthlyAdvice:true,confirmAI:false,expectedRevision:'0'};assert.equal((await f.post(0,growth)).status,400);
  assert.equal((await f.post(1,{...growth,requestId:randomUUID(),confirmAI:true})).status,200);
  const view=await (await f.get(0)).json();assert.equal(view.settings.email,true);assert.equal(view.settings.revision,'2');assert.equal(view.growth.preferences.monthlyAdvice,true);assert.ok(view.growth.preferences.aiConsentAt);
 }finally{await f.close();}
});
test('quotation drafts and command receipts commit together and retries create one draft',async()=>{
 const f=await fixture();try{
  const owner=randomBytes(32).toString('hex'),buyer='buyer-'+randomUUID(),offer=(await f.one.commerce.search(request,owner)).comparisons[0].offers[0],enquiry=await f.one.enquiries.buyerAction(buyer,{action:'create',requestId:randomUUID(),offerToken:offer.offerToken,confirm:true,message:'Please quote.'},{owner});
  const input={action:'quote_draft',enquiryId:enquiry.id,amountMinor:12345,currency:'USD',terms:'One chair.',validUntil:new Date(Date.now()+3600000).toISOString(),requestId:randomUUID()},responses=await Promise.all([f.post(0,input),f.post(1,input)]);assert.ok(responses.every(response=>response.status===200));const quotes=await Promise.all(responses.map(response=>response.json()));assert.equal(quotes[0].result.id,quotes[1].result.id);
  const original=a.put;a.put=async function(domain,...args){if(domain==='supplier_command')throw Error('Injected journal failure');return original.call(this,domain,...args);};
  try{await assert.rejects(f.one.workspace.act(f.user,{...input,requestId:randomUUID()}),/Injected journal failure/);}finally{a.put=original;}
  assert.equal((await a.pool.query('SELECT count(*)::integer AS n FROM agentibe_quotations WHERE supplier_id=$1',[f.id])).rows[0].n,1);
  const sent=await f.post(1,{action:'quote_send',quoteId:quotes[0].result.id,checkoutUrl:f.url+'/checkout',confirm:true});assert.equal(sent.status,200);assert.equal((await f.one.quotations.forBuyer(buyer,[enquiry.id]))[0].status,'sent');
 }finally{await f.close();}
});
test('supplier delivery reports do not complete purchases or unlock reviews; responses remain moderated',async()=>{
 const f=await fixture();try{
  const buyer='buyer-'+randomUUID(),order=await sale(f,{buyer}),input={action:'delivery_update',orderKey:order.key,status:'supplier_reported_complete',note:'Supplier says work is complete.',requestId:randomUUID()};
  const first=await f.post(0,input),retry=await f.post(1,input);assert.equal(first.status,200);assert.equal((await first.json()).result.id,(await retry.json()).result.id);
  const stored=(await f.accounts.page(f.id,'orders',f.owner)).items[0];assert.notEqual(stored.fulfillment,'confirmed');await assert.rejects(f.accounts.addReview(f.id,order.supplierOrderId,{rating:5,text:'Review'},{role:'buyer',id:buyer,accountId:buyer}),/Completed transaction/);
  await f.accounts.markFulfillment(f.id,order.supplierOrderId,{evidenceRef:'independently-confirmed-completion'},f.integration);
  const review=await f.accounts.addReview(f.id,order.supplierOrderId,{rating:5,text:'Good service'},{role:'buyer',id:buyer,accountId:buyer});await f.accounts.moderateReview(review.id,{status:'published',reason:'Fixture review approved'},admin);
  assert.equal((await f.post(0,{action:'review_response',requestId:randomUUID(),reviewId:review.id,message:'Thank you.'})).status,200);
  const view=await (await f.get(1)).json();assert.equal(view.deliveryUpdates.length,1);assert.equal(view.reviewResponses[0].status,'pending_moderation');assert.equal(view.reviews[0].status,'published');assert.equal(view.commissionLedger.length,1);
 }finally{await f.close();}
});
test('credential changes are revision-guarded, invalidate tests and atomically schedule notices',async()=>{
 const f=await fixture();try{
  const initial=(await (await f.get(0)).json()).connections[0],input={action:'credential_save',websiteId:f.siteId,secret:f.secret,expectedVersion:initial.credential.version};
  const original=a.enqueue;a.enqueue=async()=>{throw Error('Injected notification failure');};try{await assert.rejects(f.one.workspace.act(f.user,input),/Injected notification failure/);}finally{a.enqueue=original;}
  assert.equal((await f.credentials.meta(f.id,f.siteId,f.owner)).version,initial.credential.version);
  const saved=await f.post(0,input);assert.equal(saved.status,200);const meta=(await saved.json()).result;assert.notEqual(meta.version,initial.credential.version);assert.equal((await f.post(1,input)).status,409);
  const changed=(await (await f.get(1)).json()).connections[0];assert.equal(changed.live,false);assert.equal(changed.test,null);
  await f.expireTest();const tested=await f.post(1,{action:'connection_test',websiteId:f.siteId,query:'office chair',confirmReadOnly:true});assert.equal(tested.status,200);assert.equal((await tested.json()).result.status,'passed');
  const reviewed=await f.post(0,{action:'request_pilot_review',websiteId:f.siteId});assert.equal(reviewed.status,200);assert.equal((await f.post(1,{action:'request_pilot_review',websiteId:f.siteId})).status,200);
  assert.equal((await a.pool.query("SELECT count(*)::integer AS n FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue='connection_review'",[f.id])).rows[0].n,1);
  const pending=(await (await f.get(0)).json()).connections[0];assert.equal(pending.connectionComplete,true);assert.equal(pending.live,false);assert.equal(pending.reviewStatus,'pending_review');
  await f.drafts.record(f.token,f.url,'assessment',{status:'needs_admin_review'});
  const revoked=await f.post(1,{action:'credential_revoke',websiteId:f.siteId,expectedVersion:meta.version});assert.equal(revoked.status,200);assert.equal((await revoked.json()).result.stored,false);
 }finally{await f.close();}
});
