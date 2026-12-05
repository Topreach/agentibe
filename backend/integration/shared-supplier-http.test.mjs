import {registrationTerms} from '../src/supplier-registration.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedOnboarding} from '../src/shared/onboarding.mjs';
import {SharedCommerce} from '../src/shared/commerce.mjs';
import {SharedEnquiries} from '../src/shared/enquiries.mjs';
import {SharedQuotations} from '../src/shared/quotations.mjs';
import {SharedSupplierHttp} from '../src/shared/supplier-http.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
test.after(async()=>{await a.close();await b.close();});
async function fixture(){
 const f=await registryFixture(a,{tracking:true});await f.test();await f.publish({trackingApproved:true});
 const runtime=new SharedCommerce({registry:f.registry});await runtime.migrate();
 const enquiries=new SharedEnquiries({store:a,resolveOffer:runtime.resolveEnquiryOffer.bind(runtime)});await enquiries.migrate();
 const quotes=new SharedQuotations({store:a,runtime,keyRing:f.keyRing});await quotes.migrate();
 const authB=new SharedAuth({store:b,role:'supplier',onRegistered:(user,context)=>new SharedOnboarding({store:b}).claim(user,context)}),enquiriesB=new SharedEnquiries({store:b}),quotesB=new SharedQuotations({store:b,runtime,keyRing:f.keyRing});
 const one=createPreviewServer({supplierHttpService:new SharedSupplierHttp({auth:f.auth,drafts:f.drafts,enquiries,quotations:quotes,accounts:f.accounts})}),two=createPreviewServer({supplierHttpService:new SharedSupplierHttp({auth:authB,drafts:new SharedOnboarding({store:b}),enquiries:enquiriesB,quotations:quotesB,accounts:f.accounts})});
 one.listen(0,'127.0.0.1');two.listen(0,'127.0.0.1');await Promise.all([once(one,'listening'),once(two,'listening')]);
 const origins=[one,two].map(server=>'http://127.0.0.1:'+server.address().port);
 const post=(i,path,input,cookie,extra={})=>fetch(origins[i]+path,{method:'POST',headers:{Origin:origins[i],'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...extra},body:JSON.stringify(input)});
 const get=(i,path,cookie)=>fetch(origins[i]+path,{headers:cookie?{Cookie:cookie}:{}});
 const close=()=>Promise.all([one,two].map(server=>new Promise(resolve=>server.close(resolve))));
 const user=await f.auth.user(f.id),session=await f.auth.issue(user),cookie='agentibe_supplier_session='+session.token;
 const owner=randomBytes(32).toString('hex'),buyer='buyer-'+randomUUID(),offer=(await runtime.search(request,owner)).comparisons[0].offers[0];
 const enquiry=await enquiries.buyerAction(buyer,{action:'create',requestId:randomUUID(),offerToken:offer.offerToken,confirm:true,message:'Please quote one chair.'},{owner});
 return {...f,runtime,enquiries,quotes,cookie,post,get,close,enquiry,buyer,user,searchOwner:owner};
}
test('supplier HTTP inbox and replies persist across independent pools without trusting browser account IDs',async()=>{
 const f=await fixture();try{
  assert.equal((await f.get(0,'/api/supplier-enquiries')).status,401);
  const page=await f.get(1,'/api/supplier-enquiries?websiteId='+f.siteId,f.cookie);assert.equal(page.status,200);assert.equal((await page.json()).enquiries[0].id,f.enquiry.id);
  assert.equal((await f.get(0,'/api/supplier-enquiries?websiteId=someone-elses-site',f.cookie)).status,403);
  assert.equal((await f.get(0,'/api/supplier-enquiries?limit=500',f.cookie)).status,400);
  const input={action:'enquiry_reply',enquiryId:f.enquiry.id,requestId:randomUUID(),message:'We can supply this chair.',confirm:true,accountId:'someone-else'};
  const replies=await Promise.all([f.post(0,'/api/supplier-enquiries',input,f.cookie),f.post(1,'/api/supplier-enquiries',input,f.cookie)]);assert.ok(replies.every(r=>r.status===200));
  const refreshed=await f.get(0,'/api/supplier-enquiries',f.cookie),data=await refreshed.json();assert.equal(data.enquiries[0].messages.length,2);assert.ok(!JSON.stringify(data).includes(f.secret));
  assert.equal((await f.post(0,'/api/supplier-enquiries',input,f.cookie,{Origin:'https://hostile.example'})).status,403);
  const other=await registryFixture(a);const foreign=await other.auth.issue(await other.auth.user(other.id));
  assert.equal((await f.post(1,'/api/supplier-enquiries',{...input,requestId:randomUUID()},'agentibe_supplier_session='+foreign.token)).status,404);
  const buyerAuth=new SharedAuth({store:a,role:'buyer'}),signed=await buyerAuth.enter('signup',{email:randomUUID()+'@example.com',password:'fixture-buyer-password-long-enough'});
  assert.equal((await f.get(0,'/api/supplier-enquiries','agentibe_supplier_session='+signed.token)).status,401);
 }finally{await f.close();}
});
test('supplier HTTP draft, send and withdrawal feed the buyer quotation view',async()=>{
 const f=await fixture();try{
  const response=await f.post(0,'/api/supplier-enquiries',{action:'quote_draft',enquiryId:f.enquiry.id,amountMinor:12345,currency:'USD',terms:'One chair.',validUntil:new Date(Date.now()+3600000).toISOString()},f.cookie);assert.equal(response.status,200);const draft=(await response.json()).result;
  assert.deepEqual(await f.quotes.forBuyer(f.buyer,[f.enquiry.id]),[]);
  const sentResponse=await f.post(1,'/api/supplier-enquiries',{action:'quote_send',quoteId:draft.id,checkoutUrl:f.url+'/checkout',confirm:true},f.cookie);assert.equal(sentResponse.status,200);const sent=(await sentResponse.json()).result;
  assert.equal((await f.quotes.forBuyer(f.buyer,[f.enquiry.id]))[0].version,sent.version);
  const inbox=await f.get(0,'/api/supplier-enquiries',f.cookie);assert.equal((await inbox.json()).quotations[0].checkoutUrl,f.url+'/checkout');
  const withdrawn=await f.post(0,'/api/supplier-enquiries',{action:'quote_withdraw',quoteId:draft.id,confirm:true},f.cookie);assert.equal(withdrawn.status,200);
  await assert.rejects(f.quotes.accept(f.buyer,{quoteId:draft.id,version:sent.version,confirm:true},{owner:f.searchOwner}),e=>e.status===409);
 }finally{await f.close();}
});
test('supplier HTTP login, password confirmation and logout use only shared supplier sessions',async()=>{
 const f=await fixture();try{
  const login=await f.post(0,'/api/supplier-login',{email:f.user.email,password:'registry-fixture-password-long-enough'});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];assert.ok(!JSON.stringify(await login.json()).includes('password'));
  const session=await f.get(1,'/api/supplier-session',cookie);assert.equal((await session.json()).user.id,f.id);
  const input={currentPassword:'registry-fixture-password-long-enough',newPassword:'changed-fixture-password-long-enough',confirmPassword:'wrong'};
  assert.equal((await f.post(1,'/api/supplier-change-password',input,cookie)).status,400);
  const changed=await f.post(1,'/api/supplier-change-password',{...input,confirmPassword:input.newPassword},cookie);assert.equal(changed.status,200);
  assert.equal((await f.get(0,'/api/supplier-enquiries',cookie)).status,401);
  const fresh=await f.post(0,'/api/supplier-login',{email:f.user.email,password:input.newPassword});assert.equal(fresh.status,200);const newCookie=fresh.headers.get('set-cookie').split(';')[0];
  assert.equal((await f.post(1,'/api/supplier-logout',{},newCookie)).status,200);assert.equal((await f.get(0,'/api/supplier-enquiries',newCookie)).status,401);
 }finally{await f.close();}
});

test('supplier notification pages stay bounded and read acknowledgements cannot cross accounts',async()=>{
 const f=await fixture();try{
  for(let i=0;i<3;i++)await a.put('supplier_notification',f.id,'fixture-note-'+i,{title:'Fixture activity '+i,message:'Supplier-only activity.',createdAt:new Date().toISOString(),read:false});
  await a.put('supplier_notification','unrelated-company-'+randomUUID(),'private-note',{title:'Private',message:'Never expose this.',createdAt:new Date().toISOString(),read:false});
  const first=await f.get(0,'/api/supplier-notifications?limit=2',f.cookie);assert.equal(first.status,200);const page=await first.json();assert.equal(page.notifications.length,2);assert.equal(page.page.hasMore,true);assert.ok(!JSON.stringify(page).includes('Never expose'));
  const second=await f.get(1,'/api/supplier-notifications?limit=2&cursor='+page.page.nextCursor,f.cookie);assert.equal(second.status,200);const older=await second.json();assert.equal(older.notifications.length,1);assert.notEqual(older.notifications[0].id,page.notifications[0].id);
  const read=await f.post(1,'/api/supplier-notifications',{action:'notification_read',id:page.notifications[0].id},f.cookie);assert.equal(read.status,200);assert.equal((await read.json()).result.read,true);
  assert.equal((await f.post(0,'/api/supplier-notifications',{action:'notification_read',id:'private-note'},f.cookie)).status,404);
  assert.equal((await f.get(0,'/api/supplier-notifications?limit=101',f.cookie)).status,400);
 }finally{await f.close();}
});
test('a supplier storage outage returns retryable 503 without leaking database details or using legacy auth',async()=>{
 const auth={role:'supplier',store:a,session:async()=>{throw Object.assign(Error('postgres internal host secret-fixture'),{code:'08006'});}};
 const service=new SharedSupplierHttp({auth,drafts:{},enquiries:{},quotations:{}}),server=createPreviewServer({supplierHttpService:service});server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/supplier-session');assert.equal(response.status,503);assert.ok(!(await response.text()).includes('secret-fixture'));}finally{await new Promise(resolve=>server.close(resolve));}
});

test('supplier workspace write limits are atomic across application instances',async()=>{
 const f=await fixture();try{
  const key=createHash('sha256').update('supplier-http:v1:'+f.id+':POST').digest('hex');
  await a.pool.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,59,clock_timestamp()+interval '1 minute')",[key]);
  const input={action:'enquiry_reply',enquiryId:f.enquiry.id,requestId:randomUUID(),message:'One allowed reply.',confirm:true};
  const responses=await Promise.all([f.post(0,'/api/supplier-enquiries',input,f.cookie),f.post(1,'/api/supplier-enquiries',{...input,requestId:randomUUID()},f.cookie)]);
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,429]);assert.equal(responses.find(r=>r.status===429).headers.get('retry-after'),'60');
  assert.equal((await f.enquiries.page('buyer',f.buyer)).enquiries[0].messages.length,2);
 }finally{await f.close();}
});

test('supplier registration resumes a shared draft, claims it atomically and rejects personal email and stale drafts',async()=>{
 const f=await fixture();try{
  const host=randomUUID()+'.example.com',url='https://'+host,profile={email:'owner@'+host,password:'new-supplier-password-long-enough',confirmPassword:'new-supplier-password-long-enough',companyName:'New supplier',companyWebsite:url,representativeName:'Company owner',position:'Owner',businessType:'services',offerings:'Web development',country:'BH',termsAccepted:true,termsVersion:registrationTerms.version};
  const created=await f.post(0,'/api/supplier-draft',{business:{name:profile.companyName,supplierCountry:'BH'},websites:[{id:'website-draft',url,productSystem:'unknown',progress:'profile'}],expectedRevision:0});assert.equal(created.status,200);const draftCookie=created.headers.get('set-cookie').split(';')[0],draft=(await created.json()).draft;
  const resumed=await f.get(1,'/api/supplier-draft',draftCookie);assert.equal((await resumed.json()).draft.revision,draft.revision);
  const personal=await f.post(1,'/api/supplier-signup',{...profile,email:'someone@gmail.com'},draftCookie);assert.equal(personal.status,400);
  const signed=await f.post(1,'/api/supplier-signup',profile,draftCookie);assert.equal(signed.status,200);const user=(await signed.json()).user,cookie=signed.headers.getSetCookie().find(value=>value.startsWith('agentibe_supplier_session=')).split(';')[0];assert.equal(user.role,'supplier');
  const owned=await f.get(0,'/api/supplier-draft',cookie);assert.equal(owned.status,200);assert.equal(new URL((await owned.json()).draft.websites[0].url).origin,url);
  assert.equal((await f.get(0,'/api/supplier-draft',draftCookie)).status,401);
  assert.equal((await f.post(0,'/api/supplier-signup',profile,draftCookie)).status,409);
  const raw=await f.auth.user(user.id);assert.ok(await f.drafts.readOwned(raw.draft_token,user.id));assert.equal(await f.drafts.readOwned(raw.draft_token,f.id),null);
  await assert.rejects(f.drafts.save(raw.draft_token,{business:{name:'Changed',supplierCountry:'BH'},websites:[{id:'website-draft',url,productSystem:'unknown',progress:'profile'}],expectedRevision:2},{unclaimedOnly:true}),e=>e.status===409);
 }finally{await f.close();}
});

test('shared supplier finance filters website records before pagination and retains exact scoped totals',async()=>{
 const f=await fixture();try{
  const draft=await f.drafts.read(f.token),secondUrl='https://'+randomUUID()+'.example.com',otherSite='website-two';
  await f.drafts.save(f.token,{business:draft.business,websites:[...draft.websites.map(({id,url,productSystem,progress})=>({id,url,productSystem,progress})),{id:otherSite,url:secondUrl,productSystem:'unknown',progress:'profile'}],expectedRevision:draft.revision},{ownerId:f.id});
  for(const [websiteId,amount] of [[f.siteId,10000],[otherSite,20000]])await f.accounts.recordPaidSale(f.id,{eventId:'finance-'+websiteId,orderId:'finance-order-'+websiteId,websiteId,referralId:'ref-'+websiteId,buyerAccountId:'private-buyer-'+websiteId,currency:'USD',totalMinor:amount,eligibleMinor:amount,evidenceRef:'fixture-verified-payment',lines:[{productId:'chair',title:'Chair',quantity:1}]},f.integration);
  const response=await f.get(1,'/api/supplier-finance?collection=orders&websiteId='+otherSite+'&limit=1',f.cookie);assert.equal(response.status,200);const page=await response.json();assert.equal(page.items.length,1);assert.equal(page.items[0].websiteId,otherSite);assert.equal(page.items[0].buyerAccountId,undefined);assert.equal(page.summary.currencies[0].commissionMinor,'1000');
  const ledger=await f.get(0,'/api/supplier-finance?collection=commissionLedger&websiteId='+f.siteId,f.cookie);assert.equal(ledger.status,200);assert.equal((await ledger.json()).items[0].amountMinor,500);
  const all=await f.get(0,'/api/supplier-finance?limit=1',f.cookie);const allPage=await all.json();assert.equal(allPage.page.hasMore,true);assert.equal(allPage.summary.currencies[0].commissionMinor,'1500');
  assert.equal((await f.get(0,'/api/supplier-finance?websiteId=someone-elses-site',f.cookie)).status,403);
  assert.equal((await f.get(0,'/api/supplier-finance?collection=audit',f.cookie)).status,400);
 }finally{await f.close();}
});
