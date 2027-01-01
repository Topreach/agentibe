import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {normalizeRfq} from '../src/bulk-rfq.mjs';
import {createSandboxJourney} from '../../sandbox/ecommerce/journey.mjs';
import {buyerEnquiryAction,supplierEnquiryReply,buyerEnquiries} from '../src/supplier-enquiries.mjs';
import {sendQuotation,acceptQuotation} from '../src/supplier-quotations.mjs';
const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',quantity:50,mode:'Wholesale',searchPhrase:'smartphone'};
const rfq={quantity:50,specifications:'128 GB, new condition, supplier warranty terms required',deliveryLocation:'Manama, Bahrain',requiredBy:null};
test('bulk requirements are bounded, date-valid and bound to reviewed quantity',()=>{
 for(const input of [{...rfq,quantity:0},{...rfq,quantity:51},{...rfq,requiredBy:'2027-02-30'},{...rfq,specifications:''},{...rfq,price:1}])assert.throws(()=>normalizeRfq(input,request));
 assert.deepEqual(normalizeRfq(rfq,request),rfq);
});
test('bulk request, negotiation, accepted quote and confirmed sale retain introduction and commission evidence',async()=>{
 const f=await createSandboxJourney({commercialForTests:true}),owner='a'.repeat(64),buyer='sandbox-bulk-buyer';
 try{
  const offer=(await f.runtime.search(request,owner)).comparisons[0].offers[0];assert.equal(offer.procurement.requiresQuotation,true);
  await assert.rejects(f.runtime.handoff({offerToken:offer.offerToken,buyerAccountId:buyer,confirm:true},owner),/accepted supplier quotation/);
  const input={action:'create',offerToken:offer.offerToken,message:'Please quote fifty units',rfq,confirm:true,requestId:'sandbox-bulk-command-0001'};
  const enquiry=buyerEnquiryAction(f.dashboard,buyer,input,{runtime:f.runtime,owner});
  assert.match(enquiry.reference,/^AGB-[A-F0-9]{32}$/);assert.deepEqual(enquiry.rfq,rfq);
  assert.equal(buyerEnquiryAction(f.dashboard,buyer,input,{runtime:f.runtime,owner}).id,enquiry.id);
  assert.throws(()=>buyerEnquiryAction(f.dashboard,buyer,{...input,rfq:{...rfq,specifications:'Different scope'}},{runtime:f.runtime,owner}),/different message/);
  assert.equal(buyerEnquiries(f.dashboard,'another-buyer').length,0);
  supplierEnquiryReply(f.dashboard,f.owner.accountId,{enquiryId:enquiry.id,message:'We can supply fifty; revised subtotal BHD 1000.',confirm:true,requestId:'supplier-bulk-command-0001'},f.owner);
  const draft=await f.dashboard.act(f.owner.accountId,{action:'quote_draft',enquiryId:enquiry.id,amountMinor:1000000,currency:'BHD',terms:'50 units; final delivery and tax to be confirmed. No payment guarantee.',validUntil:new Date(Date.now()+86400000).toISOString()},f.owner,{accounts:f.accounts,draft:{websites:[]}});
  const quote=sendQuotation(f.dashboard,f.owner.accountId,{quoteId:draft.id,checkoutUrl:'https://ecommerce.sandbox.example.com/bulk-checkout',confirm:true},f.owner,{runtime:f.runtime,accounts:f.accounts});
  const accepted=acceptQuotation(f.dashboard,buyer,{quoteId:quote.id,version:quote.version,confirm:true},{runtime:f.runtime,owner});
  assert.equal(Object.keys(f.accounts.data.orders).length,0,'acceptance must not create a paid order');
  const reference=new URL(accepted.url).searchParams.get('agentibe_ref');
  const row=f.runtime.db.prepare('SELECT data FROM commerce_referrals WHERE token_hash=?').get(createHash('sha256').update(reference).digest('hex'));
  const attribution=JSON.parse(row.data);assert.equal(attribution.enquiryId,enquiry.id);assert.equal(attribution.introductionReference,enquiry.reference);assert.equal(attribution.expectedEligibleMinor,1000000);
  const event={type:'sale.paid',reference,orderId:'FICTIONAL-bulk-order',transactionId:'FICTIONAL-payment',currency:'BHD',totalMinor:1000000,eligibleMinor:1000000,lines:[{productId:offer.identity.productId,quantity:50}]};
  await assert.rejects(f.runtime.paymentEvent({...event,eligibleMinor:999999},{accountId:f.owner.accountId,provider:'fictional-local-fixture'}),/subtotal differs/);
  const order=await f.runtime.paymentEvent(event,{accountId:f.owner.accountId,provider:'fictional-local-fixture'});assert.equal(order.commissionMinor,50000);
  assert.equal((await f.runtime.paymentEvent(event,{accountId:f.owner.accountId,provider:'fictional-local-fixture'})).duplicate,true);
  assert.equal(f.accounts.data.ledger.length,1);
 }finally{await f.close();}
});
