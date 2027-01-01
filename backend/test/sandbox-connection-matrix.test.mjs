import test from 'node:test';
import assert from 'node:assert/strict';
import {createSandboxJourney} from '../../sandbox/ecommerce/journey.mjs';
import {methods,richMethods} from '../../sandbox/ecommerce/methods.mjs';
import {readOfferImage} from '../src/offer-media.mjs';

const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',quantity:1,mode:'Retail',searchPhrase:'smartphone'};
const owner='a'.repeat(64);
for(const method of methods)test(method+': evidence, missing costs, buyer isolation, outage and revocation',async()=>{
 const f=await createSandboxJourney({method});
 try{
  const result=await f.runtime.search(request,owner);assert.equal(result.status,'completed');
  const offers=result.comparisons.flatMap(g=>g.offers);assert.equal(offers.length,2);
  const offer=offers[0];assert.deepEqual(offers.map(o=>o.price.amount).sort((a,b)=>a-b),[25,29]);
  assert.match(offer.description,/8 GB RAM/);assert.equal(offer.supplier.area,'Manama');assert.equal(offer.price.currency,'BHD');
  assert.equal(offer.costComparison.totalConfirmedPrice,null,'unknown delivery/tax must not become a final total');
  for(const name of ['shipping','tax','duties','fees'])assert.deepEqual(offer.costComparison[name],{amount:null,status:'unconfirmed',sourceUrl:null});
  const details=await f.runtime.buyerDetails(offer.offerToken,owner);
  assert.equal(details.checkout.available,false);assert.equal(details.reviews.count,0);assert.equal(details.reviews.averageRating,null);
  assert.ok(details.evidence.every(e=>e.kind==='supplier_statement'&&e.sourceUrl.startsWith('https://')));
  if(richMethods.has(method)){
   for(const field of ['brand','model','condition','quality','warranty','ram','storage','minimum_order_quantity','delivery','returns'])assert.equal(offer.specifications[field].status,'supplier_claim');
   assert.ok(!offer.specifications.certification);assert.ok(!offer.specifications.available_quantity);
  }else assert.ok(!offer.specifications.quality,'unmapped quality must not be invented');
  assert.throws(()=>f.runtime.offer(offer.offerToken,'b'.repeat(64)));
  assert.equal((await f.runtime.search({...request,searchArea:'Unserved test city'},owner)).registry.selected,0);
  await assert.rejects(f.runtime.handoff({offerToken:offer.offerToken,confirm:true,buyerAccountId:'sandbox-buyer'},owner),/Read-only/);
  // Missing image is a failed retrieval, never HTML presented as an image.
  f.fault.imagesUnavailable=true;
  await assert.rejects(readOfferImage(offer,0,false,{transportFactory:()=>async url=>{
   const response=await fetch(f.shopLocal+new URL(url).pathname);if(!response.ok)throw Error('Image not found');return {data:Buffer.from(await response.arrayBuffer()),headers:{'content-type':response.headers.get('content-type')}};
  }}));
  f.fault.imagesUnavailable=false;
  if(method.endsWith('-feed')){
   await assert.rejects(f.feed.receive(f.config.id,Buffer.from('{}'),{timestamp:String(Math.floor(Date.now()/1000)),signature:'invalid'}),{status:401});
   f.catalog.db.prepare('UPDATE supplier_catalog SET expires_at=0').run();
   const stale=await f.runtime.search(request,owner);assert.equal(stale.comparisons.flatMap(g=>g.offers).length,0);
  }else{
   f.fault.unavailable=true;
   const unavailable=await f.runtime.search(request,owner);assert.equal(unavailable.comparisons.flatMap(g=>g.offers).length,0);assert.notEqual(unavailable.status,'completed');
   f.fault.unavailable=false;
  }
  f.runtime.operator.pause(f.reviewId,'Sandbox revocation test',f.admin);
  assert.equal((await f.runtime.search(request,owner)).registry.selected,0);
  await assert.rejects(f.runtime.buyerDetails(offer.offerToken,owner),/no longer/);
 }finally{await f.close();}
});
