import test from 'node:test';
import assert from 'node:assert/strict';
import {retrieve} from '../src/engine.mjs';
const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',searchPhrase:'chair',quantity:1,mode:'Retail'};
const offer=id=>({id,title:'Office chair',category:'goods',transaction:'buy',supplier:{id,country:'BH',area:'Manama',name:'Fixture supplier'},price:{amount:10,currency:'USD',basis:'per_unit'},source:{url:'https://seller.example.com/chair',retrievedAt:new Date().toISOString()},attributes:{},media:[]});
const driver=(id,search)=>({id,authorized:true,categories:['goods'],supplierCountry:'BH',supplierArea:'Manama',search});
test('connection-level unsupported requirements remain visible on each offer without mutating supplier data',async()=>{
 const listing={...offer('one'),unsupportedFilters:['warranty']};
 const result=await retrieve(request,[driver('one',async()=>({listings:[listing],unsupportedFilters:['delivery_quote','warranty',null,'x'.repeat(201)]}))]);
 assert.deepEqual(result.comparisons[0].offers[0].unsupportedFilters,['warranty','delivery_quote']);
 assert.deepEqual(listing.unsupportedFilters,['warranty']);
 assert.deepEqual(result.attempts[0].unsupportedFilters,['delivery_quote','warranty']);
});
test('twelve-way fan-out returns nine fast results and aborts three stalled suppliers',async()=>{
 let aborted=0;
 const drivers=Array.from({length:12},(_,i)=>driver('connection-'+i,i<9?async()=>({listings:[offer('offer-'+i)]}):async(_query,{signal})=>new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>{aborted++;reject(Object.assign(Error('aborted'),{code:'timeout'}));},{once:true}))));
 const started=Date.now(),result=await retrieve(request,drivers,{timeoutMs:80});
 assert.equal(result.status,'partial');assert.equal(result.attempts.filter(a=>a.status==='success').length,9);assert.equal(result.attempts.filter(a=>a.status==='timeout').length,3);
 assert.equal(result.comparisons.flatMap(g=>g.offers).length,9);assert.equal(aborted,3);assert.ok(Date.now()-started<2000);
});
test('malformed, rate-limited and unauthorised suppliers do not hide a valid result or become no-match',async()=>{
 const result=await retrieve(request,[driver('valid',async()=>[offer('one')]),driver('invalid',async()=>({listings:[{}]})),driver('rate',async()=>{throw Object.assign(Error('private upstream detail'),{code:'rate_limited'});}),driver('auth',async()=>{throw Object.assign(Error('private token'),{code:'unauthorized'});})]);
 assert.equal(result.status,'partial');assert.equal(result.comparisons.flatMap(g=>g.offers).length,1);assert.equal(result.attempts[2].status,'rate_limited');assert.equal(result.attempts[3].status,'unauthorized');assert.ok(!JSON.stringify(result).includes('private'));
});


test('snapshot stock is not selectable as live answer evidence and supplier observation dates survive',async()=>{
 const {offerEvidence}=await import('../src/offer-evidence.mjs');
 const url='https://seller.example.com/chair',observed='2026-01-01T00:00:00Z';
 const listing={...offer('snapshot'),source:{url,retrievedAt:new Date().toISOString(),supplierRetrievedAt:observed,sourceType:'feed_snapshot'},attributes:{stock:{value:true,status:'supplier_claim',sourceUrl:url}}};
 const result=await retrieve(request,[driver('snapshot',async()=>[listing])]),shown=result.comparisons[0].offers[0],facts=offerEvidence(shown);
 assert.equal(shown.availabilityRequiresConfirmation,true);
 assert.equal(facts.some(f=>f.field==='stock'),false);
 assert.equal(facts.find(f=>f.field==='listed price').retrievedAt,observed);
 assert.match(facts.find(f=>f.field==='catalogue freshness').value,/confirmation/);
 const {buyerOfferDetails}=await import('../src/buyer-offer-details.mjs');const details=buyerOfferDetails(shown,{supplierAccountId:'supplier-fixture',reviews:[]});assert.equal(details.source.supplierRetrievedAt,observed);assert.equal(details.source.sourceType,'feed_snapshot');assert.equal(details.availabilityRequiresConfirmation,true);
});
