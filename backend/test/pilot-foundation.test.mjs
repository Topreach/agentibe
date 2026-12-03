import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {makeDriver} from '../src/connections/drivers.mjs';
import {presentListing,retrieve,comparison} from '../src/engine.mjs';
import {costComparison,destinationKey} from '../src/offer-costs.mjs';
import {validateRaster,readOfferImage,mediaUrl} from '../src/offer-media.mjs';
import {answerOffer,groundedSelection,offerEvidence} from '../src/offer-evidence.mjs';
const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'NG',searchArea:'Lagos',searchPhrase:'laptop',quantity:2};
const offer={id:'test:p',category:'goods',transaction:'buy',title:'Laptop',description:'Supplier description',supplier:{id:'s',country:'NG',area:'Lagos',name:'Supplier'},identity:{productId:'p',variantId:'v'},price:{amount:100,currency:'USD',basis:'per_unit'},source:{url:'https://supplier.example.com/p',retrievedAt:'2026-11-16T00:00:00Z'},attributes:{ram:{value:'32GB',status:'supplier_claim',sourceUrl:'https://supplier.example.com/p'}},media:[]};
test('Shopify query maps hosted/external videos, variant image, options and permission gate',async()=>{
 let query;const config={id:'test',name:'Supplier',type:'shopify',baseUrl:'https://supplier.example.com',apiVersion:'2026-10',tokenEnv:'TOKEN',ownerAccountId:'a',enabled:true,categories:['goods'],supplierCountry:'NG',supplierArea:'Lagos',mediaDisplayApproved:true,authorization:{approved:true,approvedBy:'operator',evidenceRef:'fixture'}};
 const data={data:{search:{pageInfo:{hasNextPage:false},nodes:[{id:'p',title:'Laptop',description:'32GB RAM',onlineStoreUrl:offer.source.url,images:{nodes:[]},media:{nodes:[{__typename:'Video',sources:[{url:'https://cdn.example.com/video.mp4',mimeType:'video/mp4'}],previewImage:{url:'https://cdn.example.com/poster.png'}},{__typename:'ExternalVideo',originUrl:'https://www.youtube.com/watch?v=example',previewImage:{url:'https://cdn.example.com/poster.png'}},{__typename:'ExternalVideo',originUrl:'javascript:alert(1)'}]},variants:{nodes:[{id:'gid://shopify/ProductVariant/1',title:'Black',selectedOptions:[{name:'Color',value:'Black'}],image:{url:'https://cdn.example.com/black.png'},availableForSale:true,price:{amount:'100',currencyCode:'USD'}}]}}]}}};
 const options={env:{TOKEN:'fake'},accountAccess:async()=>({id:'a',status:'active',connectionAccepted:true}),http:async(_url,input)=>{query=input.body.query;return {data};}};
 const result=await makeDriver(config,options).search(request);assert.match(query,/media\(first:10\)/);assert.match(query,/originUrl/);assert.equal(result.listings[0].media.filter(m=>m.type==='video').length,2);assert.equal(presentListing(result.listings[0]).media[1].previewUrl,'https://cdn.example.com/poster.png');assert.equal(result.listings[0].attributes.selected_options.value[0].value,'Black');
 const denied=await makeDriver({...config,mediaDisplayApproved:false},options).search(request);assert.deepEqual(presentListing(denied.listings[0]).media,[]);
});
test('media links reject credentials, local hosts, IPs and unsafe schemes',()=>{for(const value of ['http://cdn.example.com/p.png','https://127.0.0.1/p.png','https://localhost/p.png','https://user:pass@cdn.example.com/p.png','javascript:alert(1)'])assert.equal(mediaUrl(value),null);assert.equal(mediaUrl('https://cdn.example.com/p.png'),'https://cdn.example.com/p.png');});
test('image proxy accepts bounded real raster and rejects SVG, HTML and tiny PNG beacons',async()=>{
 const png=readFileSync(new URL('../../public/icons/buyer-192.png',import.meta.url));assert.equal(validateRaster(png,'image/png').width,192);
 for(const type of ['image/svg+xml','text/html'])assert.throws(()=>validateRaster(Buffer.from('<svg/>'),type));const small=Buffer.from(png);small.writeUInt32BE(1,16);assert.throws(()=>validateRaster(small,'image/png'));
 let configuration;const result=await readOfferImage({media:[{type:'image',url:'https://cdn.example.com/photo.png'}]},0,false,{transportFactory:options=>{configuration=options;return async()=>({data:png,headers:{'content-type':'image/png'}});}});assert.equal(result.width,192);assert.equal(configuration.responseType,'image');assert.equal(configuration.maxBytes,4000000);await assert.rejects(readOfferImage({media:[]},0));
});
const charge=(amount,status='confirmed')=>({amount,status,sourceUrl:offer.source.url});
test('cost matrix refuses incomplete, estimated, wrong quantity and wrong-destination totals',()=>{
 const complete={...offer,price:{...offer.price,costQuote:{quantity:2,destinationKey:destinationKey(request),currency:'USD',shipping:charge(20),tax:charge(10),duties:charge(0),fees:charge(0)}}};assert.equal(costComparison(complete,request).totalConfirmedPrice,230);assert.equal(costComparison(offer,request).totalConfirmedPrice,null);
 for(const change of [{quantity:1},{destinationKey:'elsewhere'},{currency:'EUR'},{tax:charge(10,'estimated')},{fees:undefined}])assert.equal(costComparison({...complete,price:{...complete.price,costQuote:{...complete.price.costQuote,...change}}},request).totalConfirmedPrice,null);
});
test('service comparisons separate mode, duration and stated deliverables without claiming equivalence',()=>{
 const service={...offer,category:'services',price:{amount:100,currency:'USD',basis:'per_project'},service:{mode:'remote',durationMinutes:60,deliverables:['One consultation']}};const groups=comparison([service,{...service,id:'two',service:{...service.service,mode:'on_site'}}],{...request,category:'services'});assert.equal(groups.length,2);assert.equal(groups[0].priceBasisGroup,'USD:per_project');assert.match(groups[0].meaning,/not established/);
});
test('evidence selection never emits model prose or allows nonexistent citations',async()=>{
 const listing=presentListing(offer),facts=offerEvidence(listing);assert.ok(facts.some(f=>f.field==='ram'&&f.value==='32GB'));assert.throws(()=>groundedSelection(listing,{evidenceIds:['invented'],unconfirmed:false}));let payload;
 const result=await answerOffer(listing,'What is the title?',{keyProvider:async()=> 'fake',fetchImpl:async(_url,options)=>{payload=JSON.parse(options.body);return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({evidenceIds:['e0'],unconfirmed:false})}]}]})};}});assert.equal(result.evidence[0].value,'Laptop');assert.equal(payload.store,false);assert.equal(payload.text.format.strict,true);assert.ok(!('reply' in result));assert.equal(groundedSelection(listing,{evidenceIds:[],unconfirmed:false}).needsSupplierConfirmation,true);
});
test('grounding handles refusal, incomplete responses, HTTP failure and empty questions',async()=>{
 const listing=presentListing(offer);for(const response of [{ok:false},{ok:true,json:async()=>({status:'incomplete'})}])await assert.rejects(answerOffer(listing,'Warranty?',{keyProvider:async()=> 'fake',fetchImpl:async()=>response}));await assert.rejects(answerOffer(listing,''));const result=await answerOffer(listing,'Warranty?',{keyProvider:async()=> 'fake',fetchImpl:async()=>({ok:true,json:async()=>({status:'completed',output:[{content:[{type:'refusal'}]}]})})});assert.equal(result.needsSupplierConfirmation,true);
});
test('supplier timeouts and authentication failures preserve other supplier offers',async()=>{
 const base={authorized:true,categories:['goods'],supplierCountry:'NG',supplierArea:'Lagos'};const result=await retrieve(request,[{...base,id:'ok',search:async()=>[offer]},{...base,id:'auth',search:async()=>{throw Object.assign(Error('private credential detail'),{code:'unauthorized'});}},{...base,id:'slow',search:async()=>new Promise(()=>{})}],{timeoutMs:20});assert.equal(result.status,'partial');assert.equal(result.comparisons[0].offers.length,1);assert.deepEqual(result.attempts.map(a=>a.status),['success','unauthorized','timeout']);assert.ok(!JSON.stringify(result).includes('private credential detail'));
});
test('offer image and Q&A HTTP routes enforce owner, method and origin and keep CSP restrictive',async()=>{
 const {createPreviewServer}=await import('../../scripts/dev-server.mjs');const session='c'.repeat(64),token='d'.repeat(64),owner=createHash('sha256').update(session).digest('hex');let calls=0;
 const png=readFileSync(new URL('../../public/icons/buyer-192.png',import.meta.url));const server=createPreviewServer({commerceService:{offer(t,o){if(t!==token||o!==owner)throw Object.assign(Error('Offer not found'),{status:404});return {offer:presentListing(offer)};}},offerImage:async()=>({bytes:png,type:'image/png'}),offerAnswer:async()=>{calls++;return {evidence:[],notice:'Unconfirmed'};}});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port,headers={'Content-Type':'application/json',Cookie:'agentibe_commerce_session='+session};try{
 const image=await fetch(base+'/api/offer-image?offerToken='+token+'&index=0',{headers});assert.equal(image.status,200);assert.match(image.headers.get('content-security-policy'),/img-src 'self' data:/);assert.equal(image.headers.get('content-type'),'image/png');assert.equal((await image.arrayBuffer()).byteLength,png.length);
 const input=JSON.stringify({offerToken:token,question:'Warranty?'});assert.equal((await fetch(base+'/api/offer-answer',{method:'POST',headers,body:input})).status,200);assert.equal(calls,1);assert.equal((await fetch(base+'/api/offer-answer',{method:'POST',headers:{...headers,Origin:'https://attacker.example'},body:input})).status,403);assert.equal((await fetch(base+'/api/offer-answer',{method:'POST',headers:{...headers,Cookie:'agentibe_commerce_session='+'a'.repeat(64)},body:input})).status,404);assert.equal((await fetch(base+'/api/offer-answer',{headers})).status,405);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('comparison cost sums use currency minor units and do not multiply ambiguous project scope',()=>{
 const o={...offer,price:{amount:0.1,currency:'USD',basis:'per_unit',costQuote:{quantity:3,destinationKey:destinationKey(request),currency:'USD',shipping:charge(0.1),tax:charge(0.1),duties:charge(0),fees:charge(0.1)}}};assert.equal(costComparison(o,{...request,quantity:3}).totalConfirmedPrice,0.6);assert.equal(costComparison({...offer,price:{...offer.price,basis:'per_project'}},request).subtotal,null);
});
