import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile,unlink } from 'node:fs/promises';
import { SupplierAccounts } from '../src/accounts.mjs';
import { makeDriver } from '../src/connections/drivers.mjs';
import { prepareSupplierSetup } from '../src/connections/setup.mjs';

const admin={role:'admin',id:'fixture-admin'};
const supplier={role:'supplier',id:'fixture-supplier-user',accountId:'supplier-1'};
const other={role:'supplier',id:'fixture-other',accountId:'supplier-2'};
const integration={role:'integration',id:'fixture-verified-ingress',accountId:'supplier-1'};
const buyer={role:'buyer',id:'fixture-buyer-user',accountId:'buyer-1'};
const profile={businessName:'Fictional supplier',website:'https://seller.example.com',country:'NG',area:'Lagos',contactEmail:'fixture@example.com'};
const sale={eventId:'paid-1',orderId:'order-1',referralId:'agentify-ref-1',buyerAccountId:'buyer-1',currency:'USD',totalMinor:10000,eligibleMinor:10000,evidenceRef:'fixture-verified-source',lines:[{productId:'p1',title:'Example product',quantity:2}]};
async function active(){const store=new SupplierAccounts();await store.create(profile,supplier);await store.attachConnection('supplier-1','connection-1',supplier);await store.setAgreement('supplier-1',{id:'agreement-1',currency:'USD',rateBps:500,eligibleBasis:'fixture net qualifying items',evidenceRef:'fixture-agreement'},admin);const agreementFingerprint=store.agreementFingerprint('supplier-1');await store.acceptCommissionAgreement('supplier-1',{agreementFingerprint},supplier);await store.recordCommissionCollectionSetup('supplier-1',{provider:'fixture',providerAccountRef:'fixture-account',eventId:'fixture-setup',mode:'deduct_at_checkout',status:'verified',evidenceRef:'fixture-provider',agreementFingerprint},integration);await store.approve('supplier-1',{authorityRef:'fixture-authority',connectionId:'connection-1',acceptanceRef:'fixture-checks'},admin);return store;}
test('guided supplier-controlled connector is the default for custom systems',()=>{
 const plan=prepareSupplierSetup({id:'s1',accountId:'a1',name:'Fixture',website:profile.website,productSystem:'custom',supplierCountry:'NG'});assert.equal(plan.route,'generate_connector');assert.equal(plan.preferredMethod,'supplier_controlled_guided_setup');assert.equal(plan.connectionDraft.ownerAccountId,'a1');
});
test('account and admin views enforce supplier separation and return defensive copies',async()=>{
 const store=await active();assert.throws(()=>store.view('supplier-1',other));await assert.rejects(store.setStatus('supplier-1','removed','reason',supplier));
 const view=store.view('supplier-1',supplier);view.account.profile.businessName='tampered';assert.equal(store.view('supplier-1',admin).account.profile.businessName,'Fictional supplier');assert.throws(()=>store.list(supplier));
});
test('approval and reactivation require authority plus an accepted connection',async()=>{
 const store=new SupplierAccounts();await store.create(profile,supplier);await assert.rejects(store.setStatus('supplier-1','active','not ready',admin));assert.equal(store.connectionAccess('supplier-1','connection-1').status,'pending_verification');
});
test('sales require attributed verified integration context and are idempotent',async()=>{
 const store=await active();await assert.rejects(store.recordPaidSale('supplier-1',sale,supplier));await assert.rejects(store.recordPaidSale('supplier-1',{...sale,referralId:''},integration));
 const result=await store.recordPaidSale('supplier-1',sale,integration);assert.equal(result.commissionMinor,500);assert.equal(result.fulfillment,'unconfirmed');assert.equal((await store.recordPaidSale('supplier-1',sale,integration)).duplicate,true);await assert.rejects(store.recordPaidSale('supplier-1',{...sale,totalMinor:20000},integration));assert.equal(store.view('supplier-1',admin).commissionLedger.length,1);
});
test('refund adjustments reverse commission without rewriting the original accrual',async()=>{
 const store=await active();await store.recordPaidSale('supplier-1',sale,integration);await store.refund('supplier-1','order-1',{eventId:'r1',eligibleRefundMinor:4000,evidenceRef:'refund-proof'},integration);let view=store.view('supplier-1',admin);assert.deepEqual(view.commissionLedger.map(x=>x.amountMinor),[500,-200]);
 await store.refund('supplier-1','order-1',{eventId:'r2',eligibleRefundMinor:6000,evidenceRef:'refund-proof-2'},integration);view=store.view('supplier-1',admin);assert.equal(view.commissionLedger.reduce((s,x)=>s+x.amountMinor,0),0);assert.equal(view.orders[0].status,'refunded');await assert.rejects(store.markFulfillment('supplier-1','order-1',{evidenceRef:'late-proof'},integration));
});
test('agreements are snapshotted and mixed currency is rejected',async()=>{
 const store=await active();await store.recordPaidSale('supplier-1',sale,integration);await store.setAgreement('supplier-1',{id:'new',currency:'USD',rateBps:1000,eligibleBasis:'new terms',evidenceRef:'new-contract'},admin);assert.equal(store.view('supplier-1',admin).orders[0].agreement.rateBps,500);await assert.rejects(store.recordPaidSale('supplier-1',{...sale,eventId:'e2',orderId:'o2',currency:'NGN'},integration));
});
test('only the authenticated buyer of a source-recorded purchase can review',async()=>{
 const store=await active();await store.recordPaidSale('supplier-1',sale,integration);await assert.rejects(store.addReview('supplier-1','order-1',{rating:1,text:'Not my order'},{...buyer,accountId:'buyer-2'}));await assert.rejects(store.addReview('supplier-1','order-1',{rating:4,text:'Too early'},buyer),/Completed transaction/);await store.markFulfillment('supplier-1','order-1',{evidenceRef:'fixture-completion'},integration);const review=await store.addReview('supplier-1','order-1',{rating:4,text:'Fixture review'},buyer);assert.equal(review.status,'pending_moderation');await store.moderateReview(review.id,{status:'published',reason:'review checked'},admin);assert.equal(store.view('supplier-1',supplier).orders[0].buyerAccountId,undefined);
});
test('query, supplier response and removal preserve sale and audit records',async()=>{
 const store=await active();await store.recordPaidSale('supplier-1',sale,integration);const query=await store.openCase('supplier-1',{orderId:'order-1',reason:'Non-fulfillment allegation',evidenceRefs:['fixture-claim']},admin);await store.respond(query.id,'Please review our dispatch evidence',supplier);await store.resolveCase(query.id,{decision:'remove',reason:'Breach established from reviewed evidence'},admin);const view=store.view('supplier-1',admin);assert.equal(view.account.status,'removed');assert.equal(view.orders.length,1);assert.ok(view.audit.some(a=>a.reason==='Breach established from reviewed evidence'));assert.equal(view.cases[0].responses.length,1);await assert.rejects(store.resolveCase(query.id,{decision:'no_breach',reason:'overwrite'},admin));
});
test('suspended account blocks subsequent product searches without contacting the seller',async()=>{
 const store=await active();let calls=0;const driver=makeDriver({id:'connection-1',ownerAccountId:'supplier-1',name:'Fixture',type:'woocommerce',baseUrl:profile.website,enabled:true,categories:['goods'],supplierCountry:'NG',supplierArea:'Lagos',authorization:{approved:true,approvedBy:'fixture',evidenceRef:'fixture'}},{accountAccess:(id,connectionId)=>store.connectionAccess(id,connectionId),http:async()=>{calls++;return {data:[],headers:{}};}});
 await driver.search({category:'goods',transaction:'buy',searchPhrase:'keyboard'});await store.setStatus('supplier-1','suspended','Pending fulfillment review',admin);await assert.rejects(driver.search({category:'goods',transaction:'buy',searchPhrase:'keyboard'}),{code:'unauthorized'});assert.equal(calls,1);
});
test('material profile changes require renewed verification',async()=>{
 const store=await active();await store.updateProfile('supplier-1',{country:'GH'},supplier);assert.equal(store.connectionAccess('supplier-1','connection-1').status,'pending_verification');assert.equal(store.view('supplier-1',admin).account.profileHistory[0].profile.country,'NG');
});
test('account records persist across a fresh store instance',async()=>{
 const file=new URL('../../work/account-test-'+Date.now()+'.json',import.meta.url);const store=await new SupplierAccounts({file}).load();try{await store.create(profile,supplier);const reopened=await new SupplierAccounts({file}).load();assert.equal(reopened.view('supplier-1',admin).account.profile.country,'NG');}finally{await unlink(file).catch(()=>{});}
});

test('public reviews are supplier-specific, published-only and omit private order references',async()=>{
 const store=await active();await store.recordPaidSale('supplier-1',sale,integration);await store.markFulfillment('supplier-1','order-1',{evidenceRef:'completion'},integration);const review=await store.addReview('supplier-1','order-1',{rating:4,text:'Delivered as agreed'},buyer);
 assert.equal(store.publicSupplierReviews('supplier-1').averageRating,null);
 await store.moderateReview(review.id,{status:'published',reason:'Policy checked'},admin);
 const result=store.publicSupplierReviews('supplier-1');assert.equal(result.averageRating,4);assert.equal(result.publishedReviewCount,1);assert.deepEqual(Object.keys(result.reviews[0]).sort(),['at','rating','text','verifiedPurchase']);result.reviews[0].text='changed';assert.equal(store.publicSupplierReviews('supplier-1').reviews[0].text,'Delivered as agreed');
 await store.create({...profile,website:'https://other-supplier.example.com'},other);assert.equal(store.publicSupplierReviews('supplier-2').publishedReviewCount,0);
 await store.moderateReview(review.id,{status:'hidden',reason:'Personal information reported'},admin);assert.equal(store.publicSupplierReviews('supplier-1').publishedReviewCount,0);
});

test('identical order numbers on separate websites retain isolated refunds, fulfilment, reviews and receipts',async()=>{
 const store=await active();
 const first=await store.recordPaidSale('supplier-1',{...sale,websiteId:'site-a'},integration);
 const second=await store.recordPaidSale('supplier-1',{...sale,eventId:'paid-2',websiteId:'site-b',referralId:'ref-b'},integration);
 assert.notEqual(first.key,second.key);assert.throws(()=>store.findOrder('supplier-1',sale.orderId),/ambiguous/);
 await assert.rejects(store.refund('supplier-1',sale.orderId,{eventId:'ambiguous',eligibleRefundMinor:100,evidenceRef:'proof'},integration),/ambiguous/);
 await store.refund('supplier-1',sale.orderId,{websiteId:'site-a',eventId:'r-site-a',eligibleRefundMinor:1000,evidenceRef:'proof'},integration);
 assert.equal(store.data.orders[first.key].commissionMinor,450);assert.equal(store.data.orders[second.key].commissionMinor,500);
 await store.markFulfillment('supplier-1',sale.orderId,{orderKey:second.key,evidenceRef:'delivery-b'},integration);
 assert.equal(store.data.orders[first.key].fulfillment,'unconfirmed');
 await store.addReview('supplier-1',sale.orderId,{orderKey:second.key,rating:5,text:'Verified second website'},buyer);
 assert.ok(store.data.reviews[second.key]);assert.equal(store.data.reviews[first.key],undefined);
 await store.recordCommissionPayment('supplier-1',sale.orderId,{orderKey:first.key,eventId:'receipt-a',evidenceRef:'bank-a',provider:'fixture',transactionRef:'tx-a',currency:'USD',type:'collection',amountMinor:450},integration);
 assert.equal(store.data.commissionPayments[0].orderKey,first.key);
});
