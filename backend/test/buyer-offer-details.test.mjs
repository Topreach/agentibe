import test from 'node:test';
import assert from 'node:assert/strict';
import {buyerOfferDetails} from '../src/buyer-offer-details.mjs';
test('channel projection excludes private fields and distinguishes reviews from supplier evidence',()=>{
 const offer={id:'o1',title:'Service',category:'services',price:{amount:null,basis:'quote'},source:{url:'https://supplier.example.com/service',retrievedAt:new Date().toISOString()},secret:'must-not-export',missingFields:['delivery'],unsupportedFilters:['schedule']};
 const result=buyerOfferDetails(offer,{supplierAccountId:'s1',reviews:[{rating:5,text:'Good',verifiedPurchase:true,at:'2026-11-22',buyerAccountId:'private'},{rating:1,text:'Unverified',verifiedPurchase:false}]});
 assert.equal(result.reviews.count,1);assert.equal(result.reviews.averageRating,5);assert.equal(result.reviews.items[0].kind,'buyer_opinion');assert.ok(result.evidence.every(e=>e.kind==='supplier_statement'));assert.equal(result.price.amount,null);assert.equal(result.comparison,null);assert.deepEqual(result.unknowns.unsupportedFilters,['schedule']);assert.ok(!JSON.stringify(result).includes('must-not-export'));assert.ok(!JSON.stringify(result).includes('buyerAccountId'));assert.ok(!JSON.stringify(result).includes('Unverified'));
});
test('review result windows are bounded without changing verified published aggregate',()=>{const result=buyerOfferDetails({id:'o',source:{}},{supplierAccountId:'s',reviews:Array.from({length:25},()=>({rating:4,text:'Review',verifiedPurchase:true}))});assert.equal(result.reviews.count,25);assert.equal(result.reviews.items.length,20);assert.equal(result.reviews.averageRating,4);});
