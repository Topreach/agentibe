import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {buildUniversalSearchPayload,canonicalCapabilities,UNIVERSAL_POLICY} from '../src/connections/universal-policy.mjs';
import {createExtendedDriver,normaliseUniversalOffer} from '../src/connections/extended-drivers.mjs';
import {readFileSync} from 'node:fs';
const request={category:'goods',transaction:'buy',searchPhrase:'Known item'};
const config={id:'example-connection',ownerAccountId:'owner',type:'agentibe-v2',enabled:true,baseUrl:'https://supplier.example.com',name:'Fixture',categories:['goods','services'],supplierCountry:'BH'};
const accountAccess=async()=>({id:'owner',status:'pilot_read_only',readOnly:true,connectionAccepted:true});
test('universal sender validates query and bytes before supplier HTTP; never trims intent',async()=>{
 let calls=0;const driver=createExtendedDriver(config,{accountAccess,http:async()=>{calls++;return {data:{contract_version:'2.0-draft',offers:[]}};}});
 await assert.rejects(()=>driver.search({...request,searchPhrase:'x'.repeat(201)}),e=>e.code==='invalid_request');
 await assert.rejects(()=>driver.search({...request,hardConstraints:['x'.repeat(16001)]}),e=>e.code==='invalid_request');
 await assert.rejects(()=>driver.search({...request,hardConstraints:Array(31).fill('required')}),e=>e.code==='invalid_request');
 assert.equal(calls,0);
 await driver.search(request);assert.equal(calls,1);
});
test('request limits clamp to verified smaller values and enforce serialized UTF8 budget',()=>{
 assert.equal(buildUniversalSearchPayload(request,{maxResults:3}).page.limit,3);
 assert.equal(buildUniversalSearchPayload(request,{maxResults:999}).page.limit,10);
 for(const maxResults of [0,-1,1.5,NaN])assert.throws(()=>buildUniversalSearchPayload(request,{maxResults}));
 assert.throws(()=>buildUniversalSearchPayload(request,{maxRequestBytes:100}),/request size/);
 assert.throws(()=>buildUniversalSearchPayload({...request,hardConstraints:[{key:'notes',text:'界'.repeat(6000)}]}),/request size/);
 assert.equal(UNIVERSAL_POLICY.maxRequestBytes,16000);
});
test('existing universal search wire and identity header stay compatible',async()=>{
 const driver=createExtendedDriver(config,{accountAccess,http:async(url,options)=>{
  assert.equal(options.headers['X-Agentibe-Connection-Id'],config.id);assert.equal(options.body.contract_version,'2.0-draft');
  assert.equal(options.body.query,request.searchPhrase);assert.equal(options.body.page.limit,10);
  return {data:{contract_version:'2.0-draft',offers:[]}};
 }});assert.equal((await driver.search(request)).listings.length,0);
});
test('native API search retains its existing longer-query behavior',async()=>{
 const driver=createExtendedDriver({...config,type:'bigcommerce'},{accountAccess,http:async(url,options)=>{assert.equal(options.body.variables.term.length,250);return {data:{data:{site:{search:{searchProducts:{products:{edges:[],pageInfo:{hasNextPage:false}}}}}}}};}});
 assert.equal((await driver.search({...request,searchPhrase:'x'.repeat(250)})).listings.length,0);
});
test('exact decimal source text and supplier timestamp survive normalization without changing numeric consumers',()=>{
 const offer=JSON.parse(readFileSync(new URL('../../contracts/universal-v2/fixtures/offers/product-fixed.json',import.meta.url),'utf8'));
 offer.pricing.amount='999999999999.123456';const value=normaliseUniversalOffer(offer,config,'2026-11-21T00:00:00Z');
 assert.equal(value.price.amountDecimal,'999999999999.123456');assert.equal(typeof value.price.amount,'number');
 assert.equal(value.source.supplierRetrievedAt,offer.source.retrieved_at);
});
test('legacy capability aliases normalize explicitly; absent optional features stay false',()=>{
 const value=canonicalCapabilities({search:true,lookup:true,verified_orders:false});assert.equal(value.offer_lookup,true);assert.equal(value.knowledge,false);assert.equal(value.verified_order_events,false);
 assert.throws(()=>canonicalCapabilities({lookup:true,offer_lookup:false}));assert.throws(()=>canonicalCapabilities({policies:'true'}));assert.throws(()=>canonicalCapabilities(null));
});
test('PHP foundation accepts canonical and legacy IDs but rejects conflicting identities',t=>{
 const binary=process.env.AGENTIBE_PHP_BINARY;
 if(!binary){t.skip('PHP runtime not configured; this is not PHP conformance certification');return;}
 const result=spawnSync(binary,[fileURLToPath(new URL('./fixtures/a03-php-identity.php',import.meta.url))],{encoding:'utf8',windowsHide:true,timeout:10000});
 assert.equal(result.status,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),{assertions:8,canonical_and_legacy:true});
});
