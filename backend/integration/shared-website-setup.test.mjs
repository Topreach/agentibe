import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {apiUseAuthorization} from '../src/api-authorization.mjs';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture} from './registry-fixture.mjs';
import {randomBytes} from 'node:crypto';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
async function fixture(){const f=await registryFixture(store);await f.test();await f.publish();const services=await createSharedServices({store,keyRing:f.keyRing,publicOrigin:'https://agentibe.example',http:f.registry.http}),user=await services.suppliers.user(f.id);return {...f,services,user,setup:services.workspace.websiteSetup};}
const declare=f=>({action:'declare_offerings',websiteId:f.siteId,category:'goods',platform:'shopify',productGroupIds:['office_chairs'],serviceGroupIds:[],confirm:true});
const config=f=>({id:'test-setup',name:'Untrusted name',accountId:'spoofed-account',website:f.url,productSystem:'shopify',supplierCountry:'US',categories:['goods'],productGroupIds:['office_chairs'],serviceGroupIds:[],connectionMethod:'existing_api'});

test('capability updates are versioned and owned, fence published offers, and become searchable only after a new test',async()=>{
 const f=await fixture(),before=await f.registry.row(f.config.id),input={action:'save_capability_profile',websiteId:f.siteId,expectedVersion:0,confirm:true,profile:{capabilities:['bulk manufacturing'],certifications:['ISO 9001'],deliveryCountries:['BH'],maximumQuantity:500,sourceUrl:f.url+'/capabilities'}};
 await assert.rejects(f.services.workspace.act(f.user,{...input,confirm:false}));
 const saved=await f.services.workspace.act(f.user,input);assert.equal(saved.requiresNewTest,true);assert.equal(saved.activated,false);assert.equal(saved.profile.version,1);assert.equal(await f.registry.current(before),null);assert.equal(await f.registry.row(f.config.id),null);
 await assert.rejects(f.services.workspace.act(f.user,input),e=>e.status===409);
 const other=await fixture();await assert.rejects(other.services.workspace.act(other.user,input),/evidence page/);
 await f.expireTest();await f.test();await f.publish();const current=await f.registry.row(f.config.id);assert.equal(current.config.capabilityProfile.version,1);
 const unchanged=await f.services.workspace.act(f.user,{...input,expectedVersion:1});assert.equal(unchanged.requiresNewTest,false);assert.ok(await f.registry.current(current));
 const result=await f.services.commerce.search({category:'goods',transaction:'buy',scope:'foreign',buyerCountry:'BH',supplierCountry:'NG',searchPhrase:'chair',quantity:50,mode:'Wholesale',requirements:{capabilities:['bulk manufacturing'],destinationCountry:'BH'}},randomBytes(32).toString('hex'),{supplierId:f.id});
 const match=result.comparisons.flatMap(g=>g.offers)[0].requirementMatch;assert.ok(match.rows.some(r=>r.criterion==='Capability'&&r.status==='source_claim_matches'));assert.ok(match.rows.some(r=>r.criterion==='Delivery coverage'&&r.status==='source_claim_matches'));
});
test('owned website declaration and setup invalidate only that website and repeat saves do not reset a passed configuration',async()=>{
 const f=await fixture();await f.drafts.record(f.token,f.url,'assessment',{status:'not_assessed',ai:{status:'not_completed',categories:[]}});
 const result=await f.setup.declare(f.user,declare(f));assert.equal(result.activated,false);assert.equal(result.configurationChanged,true);
 assert.equal((await f.registry.row(f.config.id)),null);const draft=await f.drafts.readOwned(f.token,f.id);assert.equal(draft.websites[0].setup,undefined);
 assert.equal((await f.setup.declare(f.user,declare(f))).configurationChanged,false);assert.equal((await f.drafts.readOwned(f.token,f.id)).revision,draft.revision);
 const setup=await f.setup.prepare(f.user,config(f));assert.equal(setup.ownerAccountId,f.id);assert.equal(setup.connectionDraft.supplierCountry,'NG');assert.equal(setup.connectionDraft.name,'Fixture supplier');assert.equal(setup.connectionDraft.enabled,false);
 const revision=(await f.drafts.readOwned(f.token,f.id)).revision;await f.setup.prepare(f.user,config(f));assert.equal((await f.drafts.readOwned(f.token,f.id)).revision,revision);
});
test('setup cannot bypass offering, origin, permission or security restrictions',async()=>{
 const f=await fixture();await assert.rejects(f.setup.prepare(f.user,config(f)),/offerings/);
 await f.drafts.record(f.token,f.url,'assessment',{status:'not_assessed',ai:{status:'not_completed',categories:[]}});await f.setup.declare(f.user,declare(f));
 await assert.rejects(f.setup.prepare(f.user,{...config(f),categories:['services']}),/categories/);
 await assert.rejects(f.setup.prepare(f.user,{...config(f),apiBaseUrl:'https://other.example.com'}),/separate API origin/);
 await assert.rejects(f.setup.prepare(f.user,{...config(f),productSystem:'universal'}),/platform/);
 await f.drafts.record(f.token,f.url,'apiAuthorization',{version:'old'});await assert.rejects(f.setup.prepare(f.user,config(f)),/Authorise/);
 await f.drafts.record(f.token,f.url,'assessment',{status:'blocked'});await assert.rejects(f.setup.declare(f.user,declare(f)),/Security/);
 const foreign=await fixture();await assert.rejects(foreign.setup.prepare(foreign.user,{...config(f),website:f.url}),error=>error.status===403);
});
test('failed account/commission synchronization rolls back configuration, revision and published routing',async()=>{
 const f=await fixture(),before=await f.drafts.readOwned(f.token,f.id),original=f.setup.accounts.unit.bind(f.setup.accounts);
 f.setup.accounts.unit=()=>{throw Error('injected account write failure');};
 await assert.rejects(f.setup.declare(f.user,declare(f)),/injected/);f.setup.accounts.unit=original;
 assert.equal((await f.drafts.readOwned(f.token,f.id)).revision,before.revision);assert.ok(await f.registry.row(f.config.id));
});
test('service declaration is grouped by offering and researched platform confirmation respects service mapping',async()=>{
 const f=await fixture();await f.drafts.record(f.token,f.url,'assessment',{status:'not_assessed'});
 await assert.rejects(f.setup.declare(f.user,{...declare(f),category:'services'}),/matching/);
 const input={...declare(f),category:'services',platform:'universal',productGroupIds:[],serviceGroupIds:[]};await f.setup.declare(f.user,input);
 assert.equal((await f.drafts.readOwned(f.token,f.id)).websites[0].declaration.reviewRequired,true);
 await f.drafts.record(f.token,f.url,'assessment',{status:'partial',ai:{status:'completed',categories:[{category:'services'}],serviceGroups:[],productGroups:[]}});
 await assert.rejects(f.setup.declare(f.user,{action:'confirm_platform',websiteId:f.siteId,platform:'shopify',confirm:true}),/mapped/);
 await f.setup.declare(f.user,{action:'confirm_platform',websiteId:f.siteId,platform:'custom',confirm:true});
 assert.equal((await f.drafts.readOwned(f.token,f.id)).websites[0].productSystem,'custom');
});
test('authenticated setup HTTP route uses shared identity and rejects unauthenticated and cross-origin requests',async()=>{
 const f=await fixture();await f.drafts.record(f.token,f.url,'assessment',{status:'not_assessed'});await f.setup.declare(f.user,declare(f));
 const server=createPreviewServer(f.services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port,signed=await f.services.suppliers.issue(f.user),cookie='agentibe_supplier_session='+signed.token;
 const post=(session,requestOrigin=origin)=>fetch(origin+'/api/supplier-setup',{method:'POST',headers:{'Content-Type':'application/json',Origin:requestOrigin,...(session?{Cookie:session}:{})},body:JSON.stringify(config(f))});
 try{assert.equal((await post(null)).status,401);assert.equal((await post(cookie,'https://attacker.example')).status,403);const result=await post(cookie);assert.equal(result.status,200);assert.equal((await result.json()).ownerAccountId,f.id);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('public identification is rate limited across instances and cannot activate or reset a configured website',async()=>{
 const f=await fixture(),before=await f.drafts.readOwned(f.token,f.id);let calls=0;
 f.setup.identify=async url=>{calls++;return {website:url,status:'completed',platform:{id:'shopify',confidence:'high'},connectionChanged:false};};
 await assert.rejects(f.setup.identifyPublic(f.user,{websiteId:f.siteId}),/Authorise/);
 const input={websiteId:f.siteId,confirmPublicRead:true},report=await f.setup.identifyPublic(f.user,input);assert.equal(report.platform.id,'shopify');
 await assert.rejects(f.setup.identifyPublic(f.user,input),error=>error.status===429);assert.equal(calls,1);
 const after=await f.drafts.readOwned(f.token,f.id);assert.deepEqual(after.websites[0].setup,before.websites[0].setup);assert.equal(after.websites[0].productSystem,before.websites[0].productSystem);assert.ok(await f.registry.row(f.config.id));
 assert.equal((await store.pool.query("SELECT count(*)::int AS n FROM agentibe_capacity_leases WHERE scope='website-identification:global' AND token IS NOT NULL")).rows[0].n,0);
});
test('global identification capacity and expired fencing prevent unbounded or stale external writes',async()=>{
 const f=await fixture(),leases=[];for(let i=0;i<4;i++)leases.push(await f.setup.admission.acquire('website-identification:global',4));
 try{await assert.rejects(f.setup.identifyPublic(f.user,{websiteId:f.siteId,confirmPublicRead:true}),error=>error.status===429);}finally{for(const lease of leases)await f.setup.admission.release(lease);}
 f.setup.identify=async url=>{await store.pool.query("UPDATE agentibe_capacity_leases SET expires_at=clock_timestamp()-interval '1 second' WHERE scope='website-identification:global' AND token IS NOT NULL");return {website:url,status:'completed'};};
 await assert.rejects(f.setup.identifyPublic(f.user,{websiteId:f.siteId,confirmPublicRead:true}),/expired/);
 assert.equal((await f.drafts.readOwned(f.token,f.id)).websites[0].identification,undefined);
});
test('category commission consent is required before preparing a newly declared website',async()=>{
 const f=await fixture();await f.accounts.unit(f.id,{writeAccount:true},domain=>{const account=domain.account(f.id);account.agreement=null;account.agreementAcceptance=null;account.websiteAgreements={};return account;});
 await f.setup.declare(f.user,declare(f));const account=await f.accounts.account(f.id);assert.equal(account.agreement.kind,'category_schedule');
 await assert.rejects(f.setup.prepare(f.user,config(f)),/Accept/);
 const fingerprint=await f.accounts.agreementFingerprint(f.id,f.siteId);await f.accounts.acceptCommissionAgreement(f.id,{websiteId:f.siteId,agreementFingerprint:fingerprint},f.owner);
 assert.equal((await f.setup.prepare(f.user,config(f))).state,'awaiting_supplier_access');
});

test('editing one website leaves a second published website, credential and routing unchanged',async()=>{
 const f=await fixture(),second='website-two',url='https://'+randomUUID()+'.example.com',connectionId='second-'+randomUUID(),draft=await f.drafts.readOwned(f.token,f.id);
 await f.drafts.save(f.token,{business:draft.business,websites:[...draft.websites.map(({id,url,productSystem,progress})=>({id,url,productSystem,progress})),{id:second,url,productSystem:'universal',progress:'profile'}],expectedRevision:draft.revision},{ownerId:f.id});
 await f.drafts.record(f.token,url,'apiAuthorization',{...apiUseAuthorization,actorId:f.id});
 const configuration={...f.config,id:connectionId,baseUrl:url};await f.drafts.record(f.token,url,'setup',{productSystem:'custom',connectionDraft:configuration});
 await f.credentials.save(f.id,second,f.secret,f.owner);await f.accounts.addWebsite(f.id,{websiteId:second,url},f.owner);
 await f.accounts.attachConnection(f.id,connectionId,f.owner,{websiteId:second});
 await f.accounts.approve(f.id,{authorityRef:'fixture-second-domain',connectionId,acceptanceRef:'fixture-second-api'},{role:'admin',id:'fixture-operator'});
 const original=f.registry.http;f.registry.http=async(target,options)=>{const response=await original(target,options);response.data.listings=response.data.listings.map(item=>({...item,source:{...item.source,url:url+'/chair'}}));return response;};
 await f.registry.runTest(f.id,second,{query:'office chair',confirmReadOnly:true},f.owner);
 await f.registry.publish(f.id,second,{evidenceRef:'fixture-second-reviewed'},{role:'admin',id:'fixture-operator'});
 const before=await f.registry.row(connectionId),credential=await f.credentials.meta(f.id,second,f.owner),prior=(await f.drafts.readOwned(f.token,f.id)).websites.find(site=>site.id===second);
 await f.setup.declare(f.user,declare(f));
 assert.equal(await f.registry.row(f.config.id),null);assert.deepEqual(await f.registry.row(connectionId),before);
 assert.deepEqual(await f.credentials.meta(f.id,second,f.owner),credential);assert.deepEqual((await f.drafts.readOwned(f.token,f.id)).websites.find(site=>site.id===second),prior);
 assert.ok(await f.registry.current(await f.registry.row(connectionId)));
});

test('researched offering groups are derived from source claims, not stale cached group fields',async()=>{
 const f=await fixture();await f.drafts.record(f.token,f.url,'assessment',{status:'partial',ai:{status:'completed',categories:[{category:'goods'}],claims:[{field:'product_categories',value:'Office chairs',quote:'Our office chairs',sourceUrl:f.url+'/products'}],productGroups:[]}});
 await f.setup.declare(f.user,{action:'confirm_platform',websiteId:f.siteId,platform:'shopify',confirm:true});
 const groups=(await f.drafts.readOwned(f.token,f.id)).websites[0].assessment.ai.productGroups.map(g=>g.id);assert.ok(groups.includes('office_chairs'));
 const plan=await f.setup.prepare(f.user,{...config(f),productGroupIds:groups});assert.deepEqual(plan.connectionDraft.productGroupIds,groups);
});
