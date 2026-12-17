import test from 'node:test';import assert from 'node:assert/strict';
import {CommerceRuntime} from '../src/commerce.mjs';import {SupplierAccounts} from '../src/accounts.mjs';import {SupplierDashboard} from '../src/supplier-dashboard.mjs';import {BuyerAuth} from '../src/buyer-auth.mjs';
const owner={id:'owner',accountId:'s1',role:'supplier'},admin={id:'operator',role:'admin'},integration={id:'trusted',role:'integration',accountId:'s1'};
const request={category:'goods',transaction:'buy',scope:'foreign',buyerCountry:'BH',supplierCountry:'NG',quantity:1,mode:'Retail',searchPhrase:'chair'};
async function fixture(){const accounts=new SupplierAccounts();await accounts.create({businessName:'Fixture supplier',website:'https://seller.example.com',country:'NG',area:'Lagos'},owner);await accounts.setAgreement('s1',{id:'fixture-v1',currency:'USD',rateBps:500,eligibleBasis:'After discounts excluding tax and shipping',evidenceRef:'fixture'},admin);await accounts.acceptCommissionAgreement('s1',{agreementFingerprint:accounts.agreementFingerprint('s1')},owner);
 const config={id:'fixture-connection',ownerAccountId:'s1',name:'Fixture supplier',supplierCountry:'NG',supplierArea:'Lagos',type:'agentify-search',baseUrl:'https://seller.example.com',searchPath:'/search',categories:['goods'],tokenEnv:'FIXTURE_SECRET',enabled:false};const site={id:'primary',url:'https://seller.example.com',setup:{productSystem:'custom',connectionDraft:config}};
 const http=async()=>({headers:{},data:{listings:[{id:'chair',category:'goods',transaction:'buy',title:'Office chair',identity:{productId:'sku-chair',variantId:'variant-black'},supplier:{id:'ignored',country:'NG',area:'Lagos'},price:{amount:100,currency:'USD',basis:'per_unit',additionalCosts:'unknown'},source:{url:'https://seller.example.com/chair',retrievedAt:new Date().toISOString()},attributes:{stock:{value:true,status:'supplier_claim',sourceUrl:'https://seller.example.com/chair'}},media:[]}],unsupportedFilters:[]}});
 const dashboard=new SupplierDashboard({file:':memory:',testHttp:http});await dashboard.act('s1',{action:'credential_save',websiteId:'primary',secret:'fixture-not-real-credential-123456'},owner,{accounts,draft:{websites:[site]}});await dashboard.act('s1',{action:'connection_test',websiteId:'primary',query:'chair',confirmReadOnly:true},owner,{accounts,draft:{websites:[site]}});
 await accounts.recordCommissionCollectionSetup('s1',{eventId:'setup',provider:'fixture',providerAccountRef:'merchant',evidenceRef:'fixture',mode:'deduct_at_checkout',status:'verified',agreementFingerprint:accounts.agreementFingerprint('s1')},integration);await accounts.attachConnection('s1',config.id,owner);await accounts.approve('s1',{connectionId:config.id,authorityRef:'fixture-authority',acceptanceRef:'fixture-acceptance'},admin);
 const runtime=new CommerceRuntime({accounts,dashboard,siteReader:(id,website)=>id==='s1'&&website==='primary'?site:null,http});runtime.publish('s1','primary',{evidenceRef:'fixture',trackingApproved:true},admin);
 const buyers=new BuyerAuth({file:':memory:'}),buyer=buyers.google({sub:'rehearsal-sub',email:'buyer@example.com',name:'Rehearsal Buyer',email_verified:true});return {accounts,dashboard,runtime,buyers,buyer,close(){runtime.close();dashboard.close();buyers.close();}};}
const cookies=response=>(response.headers.getSetCookie?.()||[]).map(c=>c.split(';')[0]);
test('full buyer loop over HTTP: search, enquiry, handoff, buyer-confirmed purchase and commission',async()=>{
 const f=await fixture(),{createPreviewServer}=await import('../../scripts/dev-server.mjs'),server=createPreviewServer({commerceService:f.runtime,accountService:f.accounts,dashboardService:f.dashboard,buyerService:f.buyers});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port,buyerCookie='agentibe_buyer_session='+f.buyer.token;
 const post=async(path,input,cookie='')=>{const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(input)});return {status:response.status,body:await response.json(),cookies:cookies(response)};};
 try{
  // Buyer states demand; the approved supplier answers through its live connection.
  const search=await post('/api/search',request);
  assert.equal(search.status,200);assert.equal(search.body.status,'completed');
  const session=search.cookies.join('; '),cookie=[session,buyerCookie].filter(Boolean).join('; ');
  const offer=search.body.comparisons[0].offers[0];assert.ok(offer.offerToken);assert.equal(offer.attributionAvailable,true);assert.equal(offer.originGroup,'foreign');

  // Enquiry reaches the supplier dashboard before the buyer proceeds.
  const enquiry=await post('/api/buyer-enquiries',{action:'create',offerToken:offer.offerToken,message:'Is the black variant in stock for delivery to Bahrain?',confirm:true},cookie);
  assert.equal(enquiry.status,200);assert.equal(enquiry.body.result.status,'awaiting_supplier');
  assert.equal(f.dashboard.rows('s1','enquiry').length,1);

  // Handoff issues a signed referral bound to the buyer and the frozen agreement.
  const handoff=await post('/api/handoff',{offerToken:offer.offerToken,confirm:true},cookie);
  assert.equal(handoff.status,200);assert.ok(handoff.body.url.includes('agentibe_ref='));

  // The buyer's orders page asks whether the purchase completed.
  const orders=await fetch(base+'/api/buyer-orders',{headers:{Cookie:cookie}});const page=await orders.json();
  assert.equal(page.confirmations.length,1);assert.equal(page.confirmations[0].title,'Office chair');
  const referralKey=page.confirmations[0].referralKey;

  // Buyer confirms the purchase — commission accrues from their attestation.
  const confirm=await post('/api/buyer-orders',{action:'confirm_purchase',referralKey,totalMinor:10000,currency:'USD',supplierOrderId:'supplier-order-9',confirm:true},cookie);
  assert.equal(confirm.status,200);assert.equal(confirm.body.result.status,'buyer_reported');
  const reportedKey=confirm.body.result.orderKey,reported=f.accounts.data.orders[reportedKey];
  assert.equal(reported.commissionMinor,500);assert.equal(reported.reportedBy,'buyer');assert.ok(Date.parse(reported.reconcileBy)>Date.now());
  assert.ok(f.dashboard.rows('s1','notification').some(n=>n.title.includes('buyer reported a purchase')));
  const policy=f.accounts.commissionPolicy('s1');assert.equal(policy.enforcement.buyerReported,1);assert.equal(policy.ready,true);

  // The supplier reports the real sale — the report is superseded, never double-charged.
  const paid=await f.runtime.paymentEvent({type:'sale.paid',reference:handoff.body.url.split('agentibe_ref=')[1].split('&')[0],orderId:'supplier-order-9',transactionId:'tx-9',currency:'USD',totalMinor:10000,eligibleMinor:10000,lines:[{productId:'sku-chair',variantId:'variant-black',quantity:1}]},{accountId:'s1',provider:'fixture'});
  assert.equal(paid.commissionMinor,500);
  assert.equal(f.accounts.data.orders[reportedKey].status,'superseded');
  assert.equal(f.accounts.data.orders[reportedKey].commissionMinor,0);
  assert.equal(f.accounts.commissionPolicy('s1').enforcement.buyerReported,0);
  const total=f.accounts.data.ledger.filter(e=>['accrual','accrual_reversal','refund_adjustment'].includes(e.type)).reduce((sum,e)=>sum+e.amountMinor,0);assert.equal(total,500);

  // Delivery is confirmed through the integration, then the buyer can review.
  await f.runtime.paymentEvent({type:'order.fulfilled',reference:handoff.body.url.split('agentibe_ref=')[1].split('&')[0],orderId:'supplier-order-9',transactionId:'fulfil-9'},{accountId:'s1',provider:'fixture'});
  const review=await post('/api/buyer-orders',{action:'review',orderKey:paid.key,rating:5,text:'Delivered on time and as described.',confirm:true},cookie);
  assert.equal(review.status,200);assert.equal(review.body.review.status,'pending_moderation');
 }finally{await new Promise(resolve=>server.close(resolve));f.close();}
});
