import test from 'node:test';import assert from 'node:assert/strict';
import {makeDriver} from '../src/connections/drivers.mjs';import {bigcommerceOffers} from '../src/bigcommerce-offers.mjs';
const config={id:'bc',ownerAccountId:'seller',name:'Seller',type:'bigcommerce',supplierCountry:'BH',categories:['goods'],enabled:true,baseUrl:'https://seller.example.com',authorization:{approved:true,approvedBy:'operator',evidenceRef:'test'}};
const product={entityId:1,name:'Chair',path:'/chair',isPriceHidden:false,variants:{pageInfo:{hasNextPage:true},edges:[{node:{entityId:10,sku:'BLUE',isPurchasable:true,prices:{price:{value:99,currencyCode:'USD'}}}},{node:{entityId:11,sku:'RED',isPurchasable:false,prices:{price:{value:119,currencyCode:'USD'}}}}]}};
test('BigCommerce variant identities and prices stay separate and hidden prices remain unknown',()=>{
 const offers=bigcommerceOffers(product,config,'2026-12-05T00:00:00Z');assert.equal(offers.length,2);assert.equal(offers[0].id,'bc:1:10');assert.equal(offers[1].price.amount,119);assert.equal(offers[1].attributes.availability.value,false);assert.equal(offers[0].attributes.stock.value,null);assert.ok(offers[0].missingSourceFields.includes('selected_variant_checkout'));assert.ok(bigcommerceOffers({...product,isPriceHidden:true},config,'2026-12-05T00:00:00Z').every(o=>o.price.amount===null));
 assert.throws(()=>bigcommerceOffers({...product,variants:{edges:Array(6).fill(product.variants.edges[0])}},config,'2026-12-05T00:00:00Z'),/Bounded/);
 assert.throws(()=>bigcommerceOffers({...product,variants:{edges:[product.variants.edges[0],product.variants.edges[0]]}},config,'2026-12-05T00:00:00Z'),/repeated/);
});
test('BigCommerce lookup refreshes the exact variant and rejects changed identity or revoked access',async()=>{
 let revoked=false,query,variables,changed=false;const driver=makeDriver(config,{accountAccess:async()=>({id:'seller',status:revoked?'suspended':'active',connectionAccepted:!revoked}),http:async(_,options)=>{query=options.body.query;variables=options.body.variables;const response={...product,entityId:changed?2:1,variants:{edges:[product.variants.edges[0]]}};return {data:{data:{site:{product:response}}}};}});
 const offer=bigcommerceOffers(product,config,'2026-12-05T00:00:00Z')[0],fresh=await driver.getOffer(offer);assert.equal(fresh.identity.variantId,'10');assert.equal(fresh.price.amount,99);assert.deepEqual(variables,{product:1,variant:10});assert.match(query,/entityIds:\[\$variant\]/);assert.equal([...query].filter(c=>c==='{').length,[...query].filter(c=>c==='}').length);
 changed=true;await assert.rejects(driver.getOffer(offer),/identity changed/);revoked=true;await assert.rejects(driver.getOffer(offer),{code:'unauthorized'});
});
