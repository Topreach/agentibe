import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChatbotSource} from '../../supplier-connectors/node/node-connector/chatbot-source.mjs';
import {createAgentibeHandler} from '../../supplier-connectors/node/node-connector/index.mjs';
import {normaliseUniversalOffer} from '../src/connections/extended-drivers.mjs';
import {products,sellerOrigin} from '../../sandbox/ecommerce/server.mjs';
import {universalOffers} from '../../sandbox/ecommerce/methods.mjs';
const offers=()=>universalOffers(products(),'chatbot-fixture');
const input={contract_version:'2.0-draft',query:'smartphone',offering_type:'product',context:{currency:'BHD',language:'en',destination:{country:'BH',area:'Manama'}},constraints:[{name:'warranty',operator:'contains',value:'one year',required:true}],page:{limit:10,cursor:null}};
function fixture(overrides={}){return createChatbotSource({website:sellerOrigin,findCandidates:async()=>({offerIds:['101','101','invented-id','102'],hasMore:false}),catalogue:{lookup:async({offer_id})=>{const value=offers().find(o=>o.offer_id===offer_id);if(!value)throw Object.assign(Error('not found'),{status:404});return value;}},...overrides});}

test('chatbot IDs hydrate only canonical records, preserve unknowns/media and declare unverified constraints',async()=>{
 const source=fixture(),result=await source.search(input);
 assert.equal(result.offers.length,2);assert.equal(result.offers[0].pricing.amount,offers()[0].pricing.amount);
 assert.equal(result.offers[0].source.url,sellerOrigin+'/products/phone-blue');
 assert.ok(result.offers[0].media.some(m=>m.type==='image'));assert.deepEqual(result.unsupported_filters,['warranty']);
 const record=normaliseUniversalOffer(result.offers[0],{id:'chatbot-fixture',name:'Fixture',baseUrl:sellerOrigin,categories:['goods'],supplierCountry:'BH',mediaDisplayApproved:true},new Date().toISOString());
 assert.equal(record.price.currency,'BHD');assert.equal(record.attributes.condition.status,'supplier_claim');
 assert.equal(source.knowledge,undefined);assert.equal(source.policies,undefined);
 await assert.rejects(()=>source.lookup({offer_id:'101',variant_id:'wrong-variant'}));
});
test('free text, invalid IDs, stale/outside-source records and private provider errors fail closed',async()=>{
 for(const response of [{reply:'The best phone is free'}, {offerIds:[123]},{offerIds:Array(51).fill('101')}])await assert.rejects(()=>fixture({findCandidates:async()=>response}).search(input));
 for(const source of [{url:'https://unapproved.example/item',retrieved_at:new Date().toISOString()},{url:sellerOrigin+'/item',retrieved_at:'2000-01-01T00:00:00Z'}])await assert.rejects(()=>fixture({catalogue:{lookup:async()=>({...offers()[0],source})}}).search({...input,page:{limit:1}}));
 await assert.rejects(()=>fixture({findCandidates:async()=>{throw Object.assign(Error('PRIVATE_PROVIDER_DETAIL'),{status:400});}}).search(input),e=>!e.message.includes('PRIVATE_PROVIDER_DETAIL')&&e.status===503);
 const noMatches=await fixture({findCandidates:async()=>({offerIds:[]})}).search(input);assert.deepEqual(noMatches.offers,[]);
});
test('service records preserve quotation-based unknown amounts without invented stock or bookings',async()=>{
 const service=JSON.parse(readFileSync(new URL('../../contracts/universal-v2/fixtures/offers/service-quote.json',import.meta.url),'utf8'));
 service.connection_id='chatbot-fixture';service.source={...service.source,url:sellerOrigin+'/services/consulting',retrieved_at:new Date().toISOString()};
 const source=fixture({findCandidates:async()=>({offerIds:[service.offer_id]}),catalogue:{lookup:async()=>service}});
 const result=await source.search({...input,offering_type:'service'});assert.equal(result.offers.length,1);assert.equal(result.offers[0].pricing.amount,null);assert.equal(result.offers[0].pricing.model,'quote_based');
 assert.equal(result.offers[0].availability.kind,'service');
});
test('timeouts retain concurrency slots for ignored cancellation; no fabricated fallback is returned',async()=>{
 const source=fixture({timeoutMs:100,maxConcurrent:1,findCandidates:()=>new Promise(()=>{})});
 await assert.rejects(()=>source.search(input),e=>e.status===503);
 await assert.rejects(()=>source.search(input),e=>e.status===429);
});
test('chatbot receives bounded search context without buyer identity or authentication',async()=>{
 let seen;const source=fixture({findCandidates:async request=>{seen=request;return {offerIds:[]};}});
 await source.search({...input,buyerEmail:'private@example.com',authorization:'PRIVATE_TOKEN',history:['private']});
 assert.ok(!JSON.stringify(seen).includes('private'));assert.ok(!JSON.stringify(seen).includes('PRIVATE_TOKEN'));
 await assert.rejects(()=>source.search({...input,query:'x'.repeat(201)}));
 const controller=new AbortController();controller.abort();await assert.rejects(()=>source.search(input,{signal:controller.signal}));
});
test('existing connector enforces dedicated credential, connection identity and read-only routes before chatbot work',async()=>{
 let calls=0;const secret='fixture-only-chatbot-read-token-long-enough',source=fixture({findCandidates:async()=>{calls++;return {offerIds:['101']};}});
 const handler=createAgentibeHandler({siteId:'chatbot-fixture',apiKey:secret,source});
 const request=(headers={},path='search',method='POST')=>new Request('https://bridge.example/agentibe/v2/'+path,{method,headers:{'Content-Type':'application/json','X-Agentibe-Connection-Id':'chatbot-fixture',...headers},body:JSON.stringify(input)});
 assert.equal((await handler.handle(request())).status,401);assert.equal(calls,0);
 assert.equal((await handler.handle(request({Authorization:'Bearer '+secret,'X-Agentibe-Connection-Id':'wrong'}))).status,403);assert.equal(calls,0);
 assert.equal((await handler.handle(request({Authorization:'Bearer '+secret},'purchase'))).status,404);assert.equal(calls,0);
 const response=await handler.handle(request({Authorization:'Bearer '+secret}));assert.equal(response.status,200);assert.equal((await response.json()).offers.length,1);assert.equal(calls,1);
});
