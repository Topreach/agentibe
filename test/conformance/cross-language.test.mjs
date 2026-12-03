import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {validateWire,checkOffer,fixtureConfig,loadFixture} from './contract-harness.mjs';
const runPhp=(t,fixture,args=[])=>{
 const binary=process.env.AGENTIBE_PHP_BINARY||'php';
 const probe=spawnSync(binary,['-v'],{encoding:'utf8',windowsHide:true,timeout:10000});
 if(probe.error?.code==='ENOENT'&&process.env.AGENTIBE_PHP_BINARY)assert.fail('Configured PHP runtime is unavailable');
 if(probe.error?.code==='ENOENT'){t.skip('PHP required for cross-language conformance; absent execution is not a pass');return null;}
 assert.equal(probe.status,0,probe.stderr);
 const result=spawnSync(binary,[fileURLToPath(new URL(fixture,import.meta.url)),...args],{encoding:'utf8',windowsHide:true,timeout:20000,maxBuffer:2_000_000});
 assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
};
test('PHP PDO/Kernel emits common schema and semantic contract for all seven golden offering models',t=>{
 const data=runPhp(t,'../../backend/test/fixtures/php-source-conformance.php');if(!data)return;
 for(const [name,offer]of Object.entries(data.lookups)){
  validateWire('Offer',offer);const listing=checkOffer(offer);const golden=loadFixture('fixtures/offers/'+name+'.json');
  assert.equal(offer.offer_id,name);assert.equal(offer.pricing.amount,golden.pricing.amount);assert.equal(offer.pricing.model,golden.pricing.model);assert.equal(offer.pricing.unit,golden.pricing.unit);assert.ok(listing.id);
 }
 for(const [type,result]of Object.entries(data.searches)){
  validateWire('SearchResponse',result);assert.equal(result.offers.length,type==='product'?2:5);
  for(const offer of result.offers){assert.equal(offer.offering_type,type);assert.ok(offer.unsupported_filters.includes('delivery_deadline'));checkOffer(offer);}
 }
 validateWire('KnowledgeResponse',data.knowledge);validateWire('PolicyResponse',data.policies);
 assert.ok(!JSON.stringify(data).includes('NEVER_EXPOSE_PRIVATE'));
 for(const name of ['missing','hidden','other-tenant','deleted'])assert.equal(data.negative[name].status,404,name);
 for(const name of ['wrong-version','oversized-limit'])assert.equal(data.negative[name].status,400,name);
 for(const name of ['wrong-key','wrong-site'])assert.equal(data.negative[name].status,401,name);
 assert.equal(data.negative['wrong-variant'].status,404);assert.equal(data.negative['wrong-method'].status,405);assert.equal(data.negative['malformed-json'].status,400);
 assert.equal(data.negative['legacy-no-version'].status,200);validateWire('SearchResponse',data.negative['legacy-no-version'].body);
 for(const [name,result] of Object.entries(data.negative))if(name!=='legacy-no-version')validateWire('ErrorResponse',result.body);
});
test('WordPress plugin PHP source outputs pass the same schema and real Agentibe normalizer',t=>{
 const plugin=fileURLToPath(new URL('../../supplier-connectors/wordpress/agentibe-wordpress-connector/agentibe-wordpress-connector.php',import.meta.url));
 const data=runPhp(t,'../../backend/test/fixtures/wordpress-plugin-harness.php',[plugin]);if(!data)return;
 assert.ok(data.passed.length>=64);const config={...fixtureConfig,id:'wordpress-test',mediaDisplayApproved:true};
 for(const result of [data.products,data.services]){validateWire('SearchResponse',result);for(const offer of result.offers)assert.ok(checkOffer(offer,config));}
 validateWire('KnowledgeResponse',data.knowledge);validateWire('PolicyResponse',data.policies);
 assert.ok(!JSON.stringify(data).includes('Never expose me'));
 assert.equal(data.services.offers[0].pricing.amount,null);assert.equal(data.services.offers[0].availability.status,'request_required');
});
