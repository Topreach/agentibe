import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {SharedCommerce} from '../src/shared/commerce.mjs';
import {SharedEnquiries} from '../src/shared/enquiries.mjs';
import {SharedQuotations} from '../src/shared/quotations.mjs';
import {registryFixture,request} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
test.after(()=>store.close());
async function fixture({bulk=false}={}){
 const f=await registryFixture(store,{tracking:true});await f.test();await f.publish({trackingApproved:true});
 const runtime=new SharedCommerce({registry:f.registry});await runtime.migrate();
 const enquiries=new SharedEnquiries({store,resolveOffer:runtime.resolveEnquiryOffer.bind(runtime)});await enquiries.migrate();
 const quotes=new SharedQuotations({store,runtime,keyRing:f.keyRing});await quotes.migrate();
 const owner=randomBytes(32).toString('hex'),buyer='buyer-'+randomUUID(),offer=(await runtime.search(bulk?{...request,mode:'Wholesale',quantity:50}:request,owner)).comparisons[0].offers[0];
 const enquiry=await enquiries.buyerAction(buyer,{action:'create',requestId:randomUUID(),offerToken:offer.offerToken,confirm:true,message:'Please quote this order.',...(bulk?{rfq:{quantity:50,specifications:'50 units with confirmed warranty',deliveryLocation:'Manama, Bahrain',requiredBy:null}}:{})},{owner});
 const draft=await quotes.saveDraft(f.id,{enquiryId:enquiry.id,amountMinor:12345,currency:'USD',terms:'One chair, agreed scope.',validUntil:new Date(Date.now()+3600000).toISOString()},f.owner);
 return {...f,runtime,enquiries,quotes,sessionOwner:owner,buyer,enquiry,draft};
}
test('quotation drafts stay private; sending is scoped, confirmed and idempotent',async()=>{
 const f=await fixture();assert.deepEqual(await f.quotes.forBuyer(f.buyer,[f.enquiry.id]),[]);
 await assert.rejects(f.quotes.send(f.id,{quoteId:f.draft.id,checkoutUrl:f.url+'/checkout'},f.owner),/Confirm/);
 await assert.rejects(f.quotes.send(f.id,{quoteId:f.draft.id,checkoutUrl:'https://unrelated.example/checkout',confirm:true},f.owner),e=>e.status===403);
 const input={quoteId:f.draft.id,checkoutUrl:f.url+'/checkout',confirm:true};
 const sent=await f.quotes.send(f.id,input,f.owner);assert.equal(sent.status,'sent');assert.deepEqual(await f.quotes.send(f.id,input,f.owner),sent);
 const visible=await f.quotes.forBuyer(f.buyer,[f.enquiry.id]);assert.equal(visible.length,1);assert.equal(visible[0].checkoutUrl,undefined);assert.equal(visible[0].agreement,undefined);
 assert.deepEqual(await f.quotes.forBuyer('another-buyer',[f.enquiry.id]),[]);
 await assert.rejects(f.quotes.accept('another-buyer',{quoteId:sent.id,version:sent.version,confirm:true},{owner:f.sessionOwner}),e=>e.status===404);
 await assert.rejects(f.quotes.accept(f.buyer,{quoteId:sent.id,version:'outdated',confirm:true},{owner:f.sessionOwner}),e=>e.status===409);
});
test('concurrent quotation acceptance creates one encrypted handoff and commission only follows verified payment',async()=>{
 const f=await fixture(),sent=await f.quotes.send(f.id,{quoteId:f.draft.id,checkoutUrl:f.url+'/checkout',confirm:true},f.owner);
 const input={quoteId:sent.id,version:sent.version,confirm:true};
 const accepted=await Promise.all([f.quotes.accept(f.buyer,input,{owner:f.sessionOwner}),f.quotes.accept(f.buyer,input,{owner:f.sessionOwner})]);assert.equal(accepted[0].url,accepted[1].url);
 const reference=new URL(accepted[0].url).searchParams.get('agentibe_ref');assert.ok(reference);
 const rows=await store.pool.query("SELECT data FROM agentibe_shared_referrals WHERE data->>'quotationId'=$1",[sent.id]);assert.equal(rows.rowCount,1);
 const stored=(await store.pool.query('SELECT data::text FROM agentibe_quotations WHERE id=$1',[sent.id])).rows[0].data;assert.ok(!stored.includes(reference));
 assert.equal((await f.accounts.page(f.id,'orders',f.owner)).items.length,0);
 const event={type:'sale.paid',reference,orderId:'quote-order',transactionId:'quote-payment',currency:'USD',totalMinor:12345,eligibleMinor:12345,lines:[{productId:'sku-chair',variantId:'variant-black',quantity:1}]},integration={accountId:f.id,provider:'verified-fixture-provider'};
 await assert.rejects(f.runtime.paymentEvent({...event,eligibleMinor:10000},integration),/subtotal differs/);
 await f.runtime.paymentEvent(event,integration);await f.runtime.paymentEvent(event,integration);
 const orders=(await f.accounts.page(f.id,'orders',f.owner)).items;assert.equal(orders.length,1);assert.equal(orders[0].commissionMinor,617);
 await assert.rejects(f.quotes.withdraw(f.id,{quoteId:sent.id,confirm:true},f.owner),e=>e.status===409);
});
test('withdrawal and supplier republication invalidate payable quotations',async()=>{
 const f=await fixture(),sent=await f.quotes.send(f.id,{quoteId:f.draft.id,checkoutUrl:f.url+'/checkout',confirm:true},f.owner);
 await f.quotes.withdraw(f.id,{quoteId:sent.id,confirm:true},f.owner);
 await assert.rejects(f.quotes.accept(f.buyer,{quoteId:sent.id,version:sent.version,confirm:true},{owner:f.sessionOwner}),e=>e.status===409);
 const g=await fixture(),second=await g.quotes.send(g.id,{quoteId:g.draft.id,checkoutUrl:g.url+'/checkout',confirm:true},g.owner);await g.publish({trackingApproved:true});
 await assert.rejects(g.quotes.accept(g.buyer,{quoteId:second.id,version:second.version,confirm:true},{owner:g.sessionOwner}),e=>e.status===409);
});

test('bulk checkout requires a quote and keeps the introduction reference in the shared referral',async()=>{
 const f=await fixture({bulk:true});
 const offer=(await f.runtime.search({...request,mode:'Wholesale',quantity:50},f.sessionOwner)).comparisons[0].offers[0];
 assert.equal(offer.procurement.requiresQuotation,true);
 await assert.rejects(f.runtime.handoff({offerToken:offer.offerToken,confirm:true,buyerAccountId:f.buyer},f.sessionOwner),/accepted supplier quotation/);
 const sent=await f.quotes.send(f.id,{quoteId:f.draft.id,checkoutUrl:f.url+'/checkout',confirm:true},f.owner);
 await f.quotes.accept(f.buyer,{quoteId:sent.id,version:sent.version,confirm:true},{owner:f.sessionOwner});
 const row=(await store.pool.query("SELECT data FROM agentibe_shared_referrals WHERE data->>'quotationId'=$1",[sent.id])).rows[0];
 assert.equal(row.data.enquiryId,f.enquiry.id);assert.equal(row.data.introductionReference,f.enquiry.reference);assert.equal(row.data.request.quantity,50);
 assert.equal((await f.accounts.page(f.id,'orders',f.owner)).items.length,0);
});
