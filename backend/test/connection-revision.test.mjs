import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {SupplierAccounts} from '../src/accounts.mjs';
import {SupplierDashboard} from '../src/supplier-dashboard.mjs';
import {connectionRevision,testObservations} from '../src/connection-revision.mjs';
const validator=new Ajv2020({strict:true});addFormats(validator);const validateReport=validator.compile(JSON.parse(readFileSync(new URL('../../contracts/universal-v2/test-report.schema.json',import.meta.url),'utf8')));
const owner={id:'owner',accountId:'s1',role:'supplier'},admin={id:'admin',role:'admin'};
async function fixture({beforeResponse=async()=>{}}={}){
 const accounts=new SupplierAccounts();await accounts.create({businessName:'Revision fixture',website:'https://supplier.example.com',country:'BH',area:'Manama'},owner);
 await accounts.setAgreement('s1',{id:'revision-test',currency:'USD',rateBps:500,eligibleBasis:'Fixture',evidenceRef:'test'},admin);
 await accounts.acceptCommissionAgreement('s1',{agreementFingerprint:accounts.agreementFingerprint('s1')},owner);
 const site={id:'site-one',url:'https://supplier.example.com',apiAuthorization:{version:'fixture-v1',acceptedBy:'owner',scopes:['catalogue_search_read'],acceptedAt:'2026-11-22T00:00:00Z'},setup:{productSystem:'custom',installerFamily:'node',connectionDraft:{id:'revision-connection',ownerAccountId:'s1',type:'agentify-search',enabled:false,name:'Fixture',supplierCountry:'BH',supplierArea:'Manama',baseUrl:'https://supplier.example.com',searchPath:'/search',categories:['goods'],tokenEnv:'TEST_KEY'}}};
 const dashboard=new SupplierDashboard({file:':memory:',testHttp:async()=>{await beforeResponse();return {data:{listings:[{id:'product',category:'goods',transaction:'buy',title:'Chair',supplier:{id:'fixture',country:'BH'},price:{amount:10,currency:'USD',basis:'per_unit'},source:{url:'https://supplier.example.com/chair',retrievedAt:'2026-11-22T00:00:00Z'},attributes:{},media:[]}]}};}});
 const draft={websites:[site]};await dashboard.act('s1',{action:'credential_save',websiteId:site.id,secret:'synthetic-revision-credential-only'},owner,{accounts,draft});
 const run=()=>dashboard.act('s1',{action:'connection_test',websiteId:site.id,query:'chair',confirmReadOnly:true},owner,{accounts,draft});
 return {accounts,dashboard,site,draft,run,view:()=>dashboard.connectionSites('s1',draft)[0]};
}
test('revision is key-order stable and scoped to website, account, permission and environment',()=>{
 const site={id:'site',accountId:'owner',url:'https://supplier.example.com',setup:{connectionDraft:{b:2,a:1}}};
 const first=connectionRevision(site,'key-version');assert.equal(first.id,connectionRevision({...site,setup:{connectionDraft:{a:1,b:2}}},'key-version').id);
 for(const changed of [{...site,id:'other'},{...site,accountId:'other'},{...site,url:'https://other.example.com'},{...site,apiAuthorization:{scopes:['other']}},{...site,setup:{...site.setup,environment:'staging'}}])assert.notEqual(connectionRevision(changed,'key-version').id,first.id);
 assert.notEqual(connectionRevision(site,'rotated').id,first.id);
});
test('live test report identifies only the checks actually executed',async()=>{
 const f=await fixture();try{const report=await f.run();assert.ok(validateReport(report),JSON.stringify(validateReport.errors));assert.equal(report.reportSchema,'connection-test-report/1');assert.equal(report.configurationRevision,f.view().revision.id);assert.equal(report.observations.search.state,'passed');assert.equal(report.observations.knowledge.state,'not_checked');assert.equal(report.observations.offer_lookup.state,'not_checked');assert.equal(report.stale,false);assert.equal(f.view().connectionComplete,true);assert.ok(!JSON.stringify(report).includes('synthetic-revision-credential'));}finally{f.dashboard.close();}
});
test('permission and configuration changes cannot reuse a prior passing report',async()=>{
 const f=await fixture();try{const report=await f.run();const old=structuredClone(f.site.apiAuthorization);f.site.apiAuthorization.scopes.push('another-scope');assert.equal(f.view().test,null);assert.equal(f.view().connectionComplete,false);f.site.apiAuthorization=old;assert.equal(f.view().test.id,report.id);f.site.setup.connectionDraft.searchPath='/changed';assert.equal(f.view().test,null);assert.equal(f.dashboard.rows('s1','connection_test').length,1);}finally{f.dashboard.close();}
});
test('credential rotation invalidates this website while preserving historical evidence',async()=>{
 const f=await fixture();try{await f.run();await f.dashboard.act('s1',{action:'credential_save',websiteId:f.site.id,secret:'synthetic-new-revision-credential'},owner,{accounts:f.accounts,draft:f.draft});assert.equal(f.view().test,null);assert.equal(f.dashboard.rows('s1','connection_test').length,1);}finally{f.dashboard.close();}
});
test('copied reports cannot cross website or account scope',async()=>{
 const f=await fixture();try{const report=await f.run();const second={...structuredClone(f.site),id:'site-two'};f.dashboard.put('s1','connection_test',{...report,id:'copied-report',websiteId:second.id});assert.equal(f.dashboard.connectionSites('s1',{websites:[second]})[0].test,null);f.dashboard.put('s2','connection_test',{...report,id:'copied-account'});assert.equal(f.dashboard.connectionSites('s2',f.draft)[0].test,null);assert.equal(f.view().test.id,report.id);}finally{f.dashboard.close();}
});
test('changing permission while a search runs records stale evidence instead of a pass',async()=>{
 let release,started;const gate=new Promise(r=>release=r),entered=new Promise(r=>started=r);
 const f=await fixture({beforeResponse:async()=>{started();await gate;}});try{const pending=f.run();await entered;f.site.apiAuthorization.version='changed-during-test';release();const report=await pending;assert.equal(report.status,'configuration_changed');assert.equal(report.stale,true);assert.equal(report.observations.search.state,'stale');assert.equal(f.view().test,null);}finally{release();f.dashboard.close();}
});
test('empty search evidence is not a matching-offer capability pass',()=>{
 assert.equal(testObservations({status:'search_reachable',sampleCount:0}).search.state,'reachable_no_matches');assert.equal(testObservations({status:'timeout'}).search.state,'failed');
});
