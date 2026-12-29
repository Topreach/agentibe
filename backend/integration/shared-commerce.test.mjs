import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedAccounts} from '../src/shared/accounts.mjs';
import {SharedAuth} from '../src/shared/auth.mjs';
import {SharedCredentials} from '../src/shared/credentials.mjs';
import {SharedOnboarding} from '../src/shared/onboarding.mjs';
import {SharedRegistry} from '../src/shared/registry.mjs';
import {SharedCommerce} from '../src/shared/commerce.mjs';
import {SharedEnquiries} from '../src/shared/enquiries.mjs';
import {SharedQuotations} from '../src/shared/quotations.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture,admin,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL test database required.');
const a=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),b=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
test.after(async()=>{await a.close();await b.close();});
async function fixture(tracking=false){
  const f=await registryFixture(a,{tracking});await f.test();await f.publish({trackingApproved:tracking});
  const one=new SharedCommerce({registry:f.registry});await one.migrate();
  const accounts=new SharedAccounts({store:b}),auth=new SharedAuth({store:b,role:'supplier'}),drafts=new SharedOnboarding({store:b}),credentials=new SharedCredentials({store:b,keyRing:f.keyRing});
  const otherRegistry=new SharedRegistry({store:b,accounts,auth,drafts,credentials,http:f.registry.http,verifyAttribution:f.registry.verifyAttribution,deadlineMs:500,healthRetryMs:1000}),two=new SharedCommerce({registry:otherRegistry});
  return {...f,one,two,otherRegistry};
}
const owner=()=>randomBytes(32).toString('hex');

test('shared searches use real adapters and offers/focus remain session-bound across server instances',async()=>{
  const f=await fixture(),session=owner(),result=await f.one.search(request,session);
  assert.equal(result.status,'completed');assert.equal(result.registry.selected,1);assert.equal(result.registry.maximumConnections,100);assert.equal(result.registry.maximumOffersPerConnection,5);
  const offer=result.comparisons[0].offers[0];assert.equal(offer.attributionAvailable,false);assert.ok(offer.offerToken);
  assert.ok(!JSON.stringify(result).includes(f.secret));assert.deepEqual(result.attempts[0].unsupportedFilters,['delivery_quote']);
  assert.equal((await f.two.offer(offer.offerToken,session)).offer.id,offer.id);
  await assert.rejects(f.two.offer(offer.offerToken,owner()),e=>e.status===404);
  const thread='thread-'+randomUUID(),focus=await f.two.focus.select(thread,offer.offerToken,session);
  assert.ok(focus.selectionId);assert.equal((await f.one.focus.read(thread,session)).focus.selectionId,focus.selectionId);
  const refreshed=(await f.one.search(request,session)).comparisons[0].offers[0];
  const reselection=await f.one.focus.select(thread,refreshed.offerToken,session);assert.notEqual(reselection.selectionId,focus.selectionId);
  await f.accounts.setStatus(f.id,'suspended','Fixture operator decision',admin);
  await assert.rejects(f.two.offer(offer.offerToken,session),e=>e.status===409);
  await assert.rejects(f.one.focus.read(thread,session),e=>e.status===409);
});

test('handoff rechecks price and variant, requires attribution and persists an opaque supplier-only referral',async()=>{
  const blocked=await fixture(),session=owner(),blockedOffer=(await blocked.one.search(request,session)).comparisons[0].offers[0];
  await assert.rejects(blocked.one.handoff({offerToken:blockedOffer.offerToken,confirm:true,buyerAccountId:'fixture-buyer'},session),e=>e.status===409);
  const f=await fixture(true),buyer='buyer-'+randomUUID(),offer=(await f.one.search(request,session)).comparisons[0].offers[0];
  await assert.rejects(f.one.handoff({offerToken:offer.offerToken,confirm:false,buyerAccountId:buyer},session),/confirmation/);
  f.setAmount(120);await assert.rejects(f.two.handoff({offerToken:offer.offerToken,confirm:true,buyerAccountId:buyer},session),/offer changed/i);
  f.setAmount(100);const handed=await f.two.handoff({offerToken:offer.offerToken,confirm:true,buyerAccountId:buyer},session),destination=new URL(handed.url);
  assert.equal(destination.origin,f.url);assert.deepEqual([...destination.searchParams.keys()],['agentibe_ref']);assert.equal(destination.searchParams.get('agentibe_ref'),handed.reference);
  assert.ok(!handed.url.includes(buyer));assert.ok(!handed.url.includes(f.secret));
  assert.equal((await f.one.referral(handed.reference,f.id)).buyerAccountId,buyer);
  await assert.rejects(f.one.referral(handed.reference,'other-company'),e=>e.status===404);
  const raw=(await a.pool.query('SELECT data::text FROM agentibe_shared_referrals WHERE token_hash=$1',[createHash('sha256').update(handed.reference).digest('hex')])).rows[0];assert.ok(!raw.data.includes(handed.reference));
});

test('verified supplier payment ingress closes shared referral, commission, refund and completion records',async()=>{
  const f=await fixture(true),session=owner(),buyer='buyer-'+randomUUID(),offer=(await f.one.search(request,session)).comparisons[0].offers[0],handoff=await f.one.handoff({offerToken:offer.offerToken,confirm:true,buyerAccountId:buyer},session);
  await f.accounts.setAgreement(f.id,{id:'future-rate',currency:'USD',rateBps:200,eligibleBasis:'Future qualifying subtotal',evidenceRef:'future-rate-review'},admin);
  const integration={accountId:f.id,provider:'verified-fixture-provider'},paid={type:'sale.paid',reference:handoff.reference,orderId:'order-1',transactionId:'payment-1',currency:'USD',totalMinor:11000,eligibleMinor:10000,lines:[{productId:'sku-chair',variantId:'variant-black',quantity:1}]};
  await assert.rejects(f.one.paymentEvent({...paid,lines:[{productId:'wrong-product',quantity:1}]},integration),/differs/);
  const results=await Promise.all([f.one.paymentEvent(paid,integration),f.two.paymentEvent(paid,integration)]);assert.equal(results.filter(result=>result.duplicate===true).length,1);
  const order=(await f.accounts.page(f.id,'orders',f.owner)).items[0];assert.equal(order.commissionMinor,500);assert.equal(order.agreement.rateBps,500);
  await f.two.paymentEvent({type:'commission.collected',reference:handoff.reference,orderId:'order-1',transactionId:'collection-1',currency:'USD',amountMinor:500},integration);
  await f.one.paymentEvent({type:'sale.refunded',reference:handoff.reference,orderId:'order-1',transactionId:'refund-1',eligibleRefundMinor:5000},integration);
  await f.two.paymentEvent({type:'commission.reversed',reference:handoff.reference,orderId:'order-1',transactionId:'reversal-1',currency:'USD',amountMinor:250},integration);
  await f.one.paymentEvent({type:'order.fulfilled',reference:handoff.reference,orderId:'order-1',transactionId:'completion-1'},integration);
  const totals=(await f.accounts.summary(f.id,f.owner)).currencies[0];assert.equal(totals.commissionMinor,'250');assert.equal(totals.collectedMinor,'250');assert.equal(totals.reversalDueMinor,'0');
  assert.equal((await f.accounts.page(f.id,'commissionLedger',f.owner)).items.length,2);
});

test('republishing fences both cached offers and supplier results still in flight',async()=>{
  const f=await fixture(),session=owner(),cached=(await f.one.search(request,session)).comparisons[0].offers[0];
  let release,entered;const gate=new Promise(resolve=>release=resolve),started=new Promise(resolve=>entered=resolve),original=f.registry.http;
  f.registry.http=async(...args)=>{entered();await gate;return original(...args);};
  const running=f.one.search(request,session);await started;await f.publish();release();
  const result=await running;assert.equal(result.comparisons.length,0);
  await assert.rejects(f.two.offer(cached.offerToken,session),e=>e.status===409);
});

test('buyer HTTP search, evidence, focus and supplier handoff share state across two application servers',async()=>{
  const f=await fixture(true),buyerA=new SharedAuth({store:a,role:'buyer'}),buyerB=new SharedAuth({store:b,role:'buyer'});await buyerA.migrate();
  let answers=0;const answer=async()=>{answers++;return {reply:'Only supplier evidence is used.',evidence:[],notice:'Unconfirmed terms remain unconfirmed.'};};
  const enquiriesA=new SharedEnquiries({store:a,resolveOffer:f.one.resolveEnquiryOffer.bind(f.one)}),enquiriesB=new SharedEnquiries({store:b,resolveOffer:f.two.resolveEnquiryOffer.bind(f.two)});await enquiriesA.migrate();
  const quotesA=new SharedQuotations({store:a,runtime:f.one,keyRing:f.keyRing}),quotesB=new SharedQuotations({store:b,runtime:f.two,keyRing:f.keyRing});await quotesA.migrate();
  const one=createPreviewServer({buyerService:buyerA,accountService:f.accounts,commerceService:f.one,offerAnswer:answer,enquiryService:enquiriesA,quotationService:quotesA}),two=createPreviewServer({buyerService:buyerB,accountService:f.two.accounts,commerceService:f.two,offerAnswer:answer,enquiryService:enquiriesB,quotationService:quotesB});
  one.listen(0,'127.0.0.1');two.listen(0,'127.0.0.1');await Promise.all([once(one,'listening'),once(two,'listening')]);
  const origin1='http://127.0.0.1:'+one.address().port,origin2='http://127.0.0.1:'+two.address().port;
  const post=(origin,path,input,cookie)=>fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(input)});
  try{
    const signup=await post(origin1,'/api/buyer-signup',{email:randomUUID()+'@example.com',password:'fixture-buyer-password-long-enough'});assert.equal(signup.status,200);let cookie=signup.headers.get('set-cookie').split(';')[0];
    const search=await post(origin1,'/api/search',request,cookie);assert.equal(search.status,200);cookie+='; '+search.headers.get('set-cookie').split(';')[0];
    const offer=(await search.json()).comparisons[0].offers[0];
    const details=await post(origin2,'/api/offer-details',{offerToken:offer.offerToken},cookie);assert.equal(details.status,200);assert.equal((await details.json()).identity.supplierId,f.id);
    const thread='thread-'+randomUUID(),focusResponse=await post(origin2,'/api/buyer-focus',{threadId:thread,offerToken:offer.offerToken},cookie);assert.equal(focusResponse.status,200);const focus=(await focusResponse.json()).focus;
    const followup=await post(origin1,'/api/buyer-followup',{threadId:thread,question:'What is the warranty?',expectedOfferId:focus.offerId,expectedSelectionId:focus.selectionId},cookie);assert.equal(followup.status,200);assert.equal((await followup.json()).searchPerformed,false);
    const stale=await post(origin2,'/api/buyer-followup',{threadId:thread,question:'What is the warranty?',expectedOfferId:focus.offerId,expectedSelectionId:'stale-selection'},cookie);assert.equal(stale.status,409);assert.equal(answers,1);
    const handoff=await post(origin2,'/api/handoff',{offerToken:offer.offerToken,confirm:true},cookie);
    assert.equal(handoff.status,200);assert.equal(new URL((await handoff.json()).url).origin,f.url);
    const enquiryResponse=await post(origin1,'/api/buyer-enquiries',{action:'create',requestId:randomUUID(),offerToken:offer.offerToken,confirm:true,message:'Please quote this order.'},cookie);assert.equal(enquiryResponse.status,200);const enquiry=(await enquiryResponse.json()).result;
    const draft=await quotesA.saveDraft(f.id,{enquiryId:enquiry.id,amountMinor:12345,currency:'USD',terms:'HTTP quotation scope.',validUntil:new Date(Date.now()+3600000).toISOString()},f.owner);
    const sent=await quotesA.send(f.id,{quoteId:draft.id,checkoutUrl:f.url+'/checkout',confirm:true},f.owner);
    const page=await fetch(origin2+'/api/buyer-enquiries',{headers:{Cookie:cookie}});assert.equal(page.status,200);assert.equal((await page.json()).quotations[0].id,sent.id);
    const accepted=await post(origin2,'/api/buyer-enquiries',{action:'quote_accept',quoteId:sent.id,version:sent.version,confirm:true},cookie);assert.equal(accepted.status,200);assert.equal(new URL((await accepted.json()).result.url).origin,f.url);

  }finally{await Promise.all([new Promise(resolve=>one.close(resolve)),new Promise(resolve=>two.close(resolve))]);}
});

test('shared result limits disclose truncation and preserve source-level unconfirmed requirements',async()=>{
 const f=await fixture(),original=f.registry.http;
 f.registry.http=async(...args)=>{const response=await original(...args),listing=response.data.listings[0];return {...response,data:{...response.data,listings:Array.from({length:6},(_,i)=>({...listing,id:'chair-'+i,title:'Office chair '+i})),coverage:{hasMore:false,exhaustive:true}}};};
 const result=await f.one.search(request,owner());
 assert.equal(result.selection.candidateOffers,5);assert.equal(result.comparisons.flatMap(g=>g.offers).length,5);
 assert.equal(result.attempts[0].coverage.applicationTruncated,true);
 assert.equal(result.attempts[0].coverage.returnedByAdapter,6);
 assert.equal(result.attempts[0].coverage.retainedForComparison,5);
 assert.equal(result.attempts[0].coverage.hasMore,true);
 assert.equal(result.attempts[0].coverage.exhaustive,false);
 assert.ok(result.comparisons[0].offers[0].unsupportedFilters.includes('delivery_quote'));
});
