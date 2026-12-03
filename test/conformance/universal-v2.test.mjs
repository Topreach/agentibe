import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgentibeHandler,createFileSource} from '../../supplier-connectors/node/node-connector/index.mjs';
import {validateWire,checkOffer,loadFixture,schema,fixtureConfig} from './contract-harness.mjs';
const clone=structuredClone;
const offerNames=['product-fixed','product-snapshot','service-quote','service-hourly','service-starting','service-fixed','service-subscription'];
for(const name of offerNames)test('shared contract and real normalizer: '+name,()=>{
 const offer=loadFixture('fixtures/offers/'+name+'.json'),before=JSON.stringify(offer);
 const listing=checkOffer(offer);assert.equal(listing.id,'example-connection:'+offer.offer_id);
 if(offer.offering_type==='service')assert.equal(listing.service.availability.status,'request_required');
 if(offer.pricing.model==='quote_based')assert.equal(listing.price.amount,null);
 assert.equal(JSON.stringify(offer),before);
});
test('baseline examples and both request types validate without modifying public reference',()=>{
 for(const name of ['product','service'])validateWire('SearchRequest',loadFixture('fixtures/requests/'+name+'.json'));
 validateWire('LookupRequest',{offer_id:'example-offer',variant_id:null});
 validateWire('PolicyResponse',loadFixture('fixtures/policies.json'));
 validateWire('KnowledgeResponse',loadFixture('fixtures/knowledge.json'));
 const current=JSON.parse(readFileSync(new URL('../../public/downloads/agentibe-adapter-contract.json',import.meta.url),'utf8'));
 assert.deepEqual(loadFixture('reference/public-contract.snapshot.json'),current);
});
test('schema rejects invalid money, numeric money and zero-valued quotation',()=>{
 for(const change of [{amount:1.25},{amount:'-1.00'},{amount:'NaN'},{model:'quote_based',amount:'0.00'},{currency:'usd'}]){
  const offer=loadFixture('fixtures/offers/product-fixed.json');Object.assign(offer.pricing,change);
  assert.throws(()=>validateWire('Offer',offer),/Contract validation failed/);
 }
});
test('requests enforce bounded results, actual 200-character Node-compatible query and explicit version',()=>{
 for(const change of [{page:{limit:11}},{page:{limit:0}},{page:{limit:1.5}},{page:{limit:1,cursor:'unsupported'}},{query:'x'.repeat(201)},{query:'   '},{contract_version:'2.0'}]){
  const input=loadFixture('fixtures/requests/product.json');Object.assign(input,change);assert.throws(()=>validateWire('SearchRequest',input));
 }
});
test('identity and origin errors are rejected by real semantic normalizer beyond schema shape',()=>{
 for(const change of [{connection_id:'other-connection'},{source:{url:'https://other.example/product',source_type:'live_api',retrieved_at:'2026-11-17T00:00:00Z'}}]){
  const offer=loadFixture('fixtures/offers/product-fixed.json');Object.assign(offer,change);validateWire('Offer',offer);assert.throws(()=>checkOffer(offer));
 }
});
test('unknown specifications, handoff consent and availability states cannot contradict evidence',()=>{
 const original=loadFixture('fixtures/offers/product-fixed.json');
 const unknown=clone(original);unknown.specifications={warranty:{value:'guaranteed',status:'unknown',source_url:original.source.url}};assert.throws(()=>checkOffer(unknown));
 const action=clone(original);action.actions=[{type:'checkout_handoff',url:original.source.url,requires_buyer_confirmation:false}];assert.throws(()=>checkOffer(action));
 const service=loadFixture('fixtures/offers/service-quote.json');service.availability.status='slots_returned';assert.throws(()=>checkOffer(service));
});
test('slot order and timezone receive semantic validation beyond JSON date syntax',()=>{
 const offer=loadFixture('fixtures/offers/service-quote.json');offer.availability={kind:'service',status:'slots_returned',slots:[{id:'slot',starts_at:'2026-11-21T10:00:00Z',ends_at:'2026-11-21T09:00:00Z',time_zone:'Asia/Bahrain',reservation:'not_reserved'}]};
 validateWire('Offer',offer);assert.throws(()=>checkOffer(offer));
 offer.availability.slots[0].ends_at='2026-11-21T11:00:00Z';offer.availability.slots[0].time_zone='invalid-zone';assert.throws(()=>checkOffer(offer));
});
test('safe optional extensions remain backward compatible; wire identity does not become stable v2',()=>{
 const offer=loadFixture('fixtures/offers/product-fixed.json');offer.future_optional_note='ignored by baseline';assert.ok(checkOffer(offer));
 assert.equal(schema.$defs.Offer.properties.contract_version.const,'2.0-draft');
});
test('observed profiles explicitly retain PHP header drift instead of hiding it',()=>{
 const profiles=loadFixture('profiles.json').profiles;
 assert.equal(profiles.find(p=>p.id==='node-0.2').identity_header,'X-Agentibe-Connection-Id');
 assert.notEqual(profiles.find(p=>p.id==='php-0.1-foundation').identity_header,profiles.find(p=>p.id==='node-0.2').identity_header);
});
test('OpenAPI operations resolve to schema definitions and require dedicated auth plus website identity',()=>{
 const api=loadFixture('openapi.json');assert.equal(api.openapi,'3.1.1');assert.deepEqual(api.security,[{catalogueBearer:[]}]);
 assert.equal(Object.keys(api.paths).length,4);
 for(const path of Object.values(api.paths))for(const operation of Object.values(path)){
  assert.ok(operation.parameters.some(p=>p.name==='X-Agentibe-Connection-Id'&&p.required));
  const refs=JSON.stringify(operation).matchAll(/\.\/baseline\.schema\.json#\/\$defs\/([A-Za-z]+)/g);
  for(const match of refs)assert.ok(schema.$defs[match[1]],match[1]);
 }
});
test('actual Node runtime/file source returns schema-valid goods and quotation services',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'agentibe-contract-'));try{
  const file=join(directory,'catalogue.json');writeFileSync(file,JSON.stringify({observedAt:new Date().toISOString(),offers:[{id:'keyboard',type:'product',title:'Known keyboard',url:'https://supplier.example.com/keyboard',amount:'12.34',currency:'USD',pricingModel:'fixed',stock:'in_stock'},{id:'app-service',type:'service',title:'Known application service',url:'https://supplier.example.com/service',amount:null,currency:'USD',pricingModel:'quote_based',serviceMode:'remote'}],policies:[],information:[]}));
  const source=createFileSource(file,{siteId:fixtureConfig.id,website:fixtureConfig.baseUrl});const apiKey='synthetic-contract-key-'.repeat(3),handler=createAgentibeHandler({siteId:fixtureConfig.id,apiKey,source});
  const headers={authorization:'Bearer '+apiKey,'x-agentibe-connection-id':fixtureConfig.id,'content-type':'application/json'};
  for(const type of ['product','service']){
   const input={contract_version:'2.0-draft',offering_type:type,query:'Known',page:{limit:1}};
   const response=await handler.POST(new Request('https://supplier.example.com/agentibe/v2/search',{method:'POST',headers,body:JSON.stringify(input)}));assert.equal(response.status,200);
   const payload=await response.json();validateWire('SearchResponse',payload);assert.equal(payload.offers.length,1);assert.ok(checkOffer(payload.offers[0]));
  }
  const rejected=await handler.POST(new Request('https://supplier.example.com/agentibe/v2/search',{method:'POST',headers:{...headers,'x-agentibe-connection-id':'other'},body:'{}'}));assert.equal(rejected.status,403);
  validateWire('ErrorResponse',await rejected.json());
  const knowledge=await handler.GET(new Request('https://supplier.example.com/agentibe/v2/knowledge',{headers}));validateWire('KnowledgeResponse',await knowledge.json());
  const policies=await handler.GET(new Request('https://supplier.example.com/agentibe/v2/policies',{headers}));validateWire('PolicyResponse',await policies.json());
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('language-neutral negative fixtures distinguish schema rejection from semantic rejection',()=>{
 for(const scenario of loadFixture('fixtures/negative-cases.json').cases){
  const value=loadFixture(scenario.fixture);
  for(const change of scenario.mutations){let object=value;for(const segment of change.path.slice(0,-1))object=object[segment];object[change.path.at(-1)]=structuredClone(change.value);}
  if(scenario.reject_at==='schema')assert.throws(()=>validateWire(scenario.definition,value),/Contract validation failed/,scenario.id);
  else{validateWire(scenario.definition,value);assert.throws(()=>checkOffer(value),undefined,scenario.id);}
 }
});
