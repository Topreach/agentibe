import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSupplierProfile,normalizeBuyerRequirements,supplierRequirementMatch,attachSupplierProfile} from '../src/supplier-matching.mjs';
import {comparison,validateRequest} from '../src/engine.mjs';
import {saveSupplierCapabilities} from '../src/supplier-declaration.mjs';
import {OnboardingStore} from '../src/onboarding-store.mjs';
import {connectionRevision} from '../src/connection-revision.mjs';
import {rankSupplierCandidates} from '../src/supplier-candidate-ranking.mjs';
import {routingGroups} from '../src/supplier-routing.mjs';
const url='https://supplier.example/capabilities',profile=()=>normalizeSupplierProfile({capabilities:['bulk manufacturing','React Native'],certifications:['ISO 9001'],qualityStandards:['new'],deliveryCountries:['BH'],serviceCountries:['BH','SA'],languages:['Arabic'],coverageComplete:false,leadTimeDays:10,minimumQuantity:5,maximumQuantity:500,sourceUrl:url},url);
const offer=(extra={})=>({id:'offer',category:'goods',title:'Office chair',transaction:'buy',supplier:{id:'supplier',name:'Supplier',country:'BH',area:'Manama'},price:{amount:100,currency:'USD',basis:'per_unit'},attributes:{brand:{value:'Example',status:'supplier_claim',sourceUrl:url}},source:{url,retrievedAt:'2026-12-29T00:00:00Z'},agentibeSupplierProfile:profile(),...extra});
const request=(requirements={})=>({category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',quantity:50,searchPhrase:'chairs',requirements});
const row=(result,name)=>result.rows.find(r=>r.criterion===name);

test('supplier capability profiles are bounded, source-scoped declarations rather than verification',()=>{
 const p=profile();assert.equal(p.status,'supplier_claim');assert.equal(p.coverageComplete,false);
 for(const input of [{...p,verified:true},{capabilities:['a'],sourceUrl:'https://other.example'},{sourceUrl:'http://supplier.example'},{sourceUrl:'https://user:password@supplier.example'},{sourceUrl:url,minimumQuantity:50,maximumQuantity:10},{sourceUrl:url,leadTimeDays:1.5},{sourceUrl:url,deliveryCountries:['Bahrain']},{sourceUrl:url,capabilities:Array(21).fill('a')}])assert.throws(()=>normalizeSupplierProfile(input,url));
 const raw={capabilities:[' bulk manufacturing ','bulk manufacturing'],sourceUrl:url};assert.deepEqual(normalizeSupplierProfile(raw,url).capabilities,['bulk manufacturing']);assert.equal(raw.capabilities.length,2);
});
test('buyer matching requirements reject invalid quantities, fields and incomparable budget definitions early',()=>{
 for(const input of [{maxLeadTimeDays:-1},{destinationCountry:'Bahrain'},{capabilities:Array(13).fill('x')},{specifications:[{field:'__proto__',value:'x'}]},{budget:{amount:200,currency:'$',basis:'per_unit'}},{budget:{amount:200,currency:'USD',basis:'unknown'}},{trustScore:100}])assert.throws(()=>validateRequest(request(input)));
 assert.equal(normalizeBuyerRequirements({}).destinationCountry,null);assert.equal(normalizeBuyerRequirements({quality:' new\nwith warranty '}).quality,'new with warranty');
});
test('capabilities, certifications and delivery coverage use explicit source claims',()=>{
 const result=supplierRequirementMatch(offer(),request({capabilities:['bulk manufacturing','Arabic'],certifications:['ISO9001'],quality:'new',destinationCountry:'BH',maxLeadTimeDays:14,specifications:[{field:'brand',value:'Example'}]}));
 assert.equal(result.conflicts,0);assert.equal(result.unconfirmed,0);assert.ok(result.matched>=7);assert.ok(result.rows.every(r=>r.evidenceLevel==='supplier_claim'));assert.match(result.notice,/do not certify/);
});
test('missing evidence remains unknown; incomplete coverage never becomes an invented rejection',()=>{
 let result=supplierRequirementMatch(offer(),request({destinationCountry:'AE',capabilities:['precision welding'],certifications:['ISO27001'],delivery:'Delivery before Friday'}));
 assert.equal(result.conflicts,0);assert.equal(result.unconfirmed,4);assert.equal(row(result,'Delivery coverage').status,'needs_confirmation');
 result=supplierRequirementMatch(offer({agentibeSupplierProfile:{...profile(),coverageComplete:true}}),request({destinationCountry:'AE'}));assert.equal(result.conflicts,1);
});
test('stated capacity, lead-time and specification conflicts stay visible',()=>{
 const result=supplierRequirementMatch(offer(),{...request({maxLeadTimeDays:7,specifications:[{field:'brand',value:'Different'}]}),quantity:501});assert.equal(result.conflicts,3);assert.equal(row(result,'Quantity capability').status,'does_not_match');
});
test('unsupported quality wording and image-like claims never produce quality verification',()=>{
 const result=supplierRequirementMatch(offer({agentibeSupplierProfile:null,attributes:{quality:{value:'excellent',status:'visual_observation',sourceUrl:url}}}),request({quality:'excellent',certifications:['ISO9001']}));assert.equal(result.matched,0);assert.equal(result.unconfirmed,2);
});
test('goods budgets retain unconfirmed charges and respect quantity and currency',()=>{
 let result=supplierRequirementMatch(offer(),request({budget:{amount:6000,currency:'USD',basis:'total_sale'}}));assert.equal(row(result,'Budget').status,'needs_confirmation');assert.match(row(result,'Budget').detail,/5000/);
 result=supplierRequirementMatch(offer(),request({budget:{amount:4000,currency:'USD',basis:'total_sale'}}));assert.equal(row(result,'Budget').status,'does_not_match');
 result=supplierRequirementMatch(offer(),request({budget:{amount:6000,currency:'EUR',basis:'total_sale'}}));assert.equal(row(result,'Budget').status,'not_comparable');
});
test('service budgets keep hourly/project and starting prices separate',()=>{
 const listing=offer({category:'services',price:{amount:100,currency:'USD',basis:'hourly'}}),query={...request({budget:{amount:5000,currency:'USD',basis:'per_project'}}),category:'services'};assert.equal(row(supplierRequirementMatch(listing,query),'Budget').status,'not_comparable');
 assert.equal(row(supplierRequirementMatch(offer({price:{amount:50,currency:'USD',basis:'per_unit',model:'starting_at'}}),request({budget:{amount:100,currency:'USD',basis:'per_unit'}})),'Budget').status,'not_comparable');
});
test('API capability evidence works without a profile and external payloads cannot impersonate registry profiles',async()=>{
 const sourced=offer({agentibeSupplierProfile:null,attributes:{technology_stack:{value:['React Native'],status:'supplier_claim',sourceUrl:url}}});assert.equal(supplierRequirementMatch(sourced,request({capabilities:['React Native']})).matched,1);
 const malicious=attachSupplierProfile({search:async()=>({listings:[offer()]})},null);assert.equal((await malicious.search()).listings[0].agentibeSupplierProfile,undefined);
 const authorised=attachSupplierProfile({search:async()=>[offer({agentibeSupplierProfile:{bad:'payload'}})]},profile());assert.deepEqual((await authorised.search())[0].agentibeSupplierProfile,profile());
});
test('requirements rank within comparable groups without hiding unresolved or conflicting offers',()=>{
 const results=comparison([offer({id:'cheap-conflict',price:{amount:1,currency:'USD',basis:'per_unit'},attributes:{brand:{value:'Different',status:'supplier_claim',sourceUrl:url}}}),offer({id:'match'}),offer({id:'unknown',attributes:{}})],request({specifications:[{field:'brand',value:'Example'}]}));assert.deepEqual(results[0].offers.map(v=>v.id),['match','unknown','cheap-conflict']);assert.equal(results[0].offers.length,3);assert.match(results[0].order,/not a verified quality/);
});
test('supplier profile updates are website-owned, revision-checked and invalidate prior connection evidence',()=>{
 const store=new OnboardingStore({file:':memory:'}),token='a'.repeat(64),actor={role:'supplier',id:'supplier',accountId:'supplier'};
 try{store.save(token,{business:{name:'Supplier',supplierCountry:'BH'},websites:[{id:'website-one',url:'https://supplier.example',productSystem:'universal'}],expectedRevision:0});store.record(token,'https://supplier.example','setup',{connectionDraft:{id:'connection',ownerAccountId:'supplier'}});const before=connectionRevision({...store.read(token).websites[0],accountId:'supplier'}).id,input={action:'save_capability_profile',websiteId:'website-one',profile:{sourceUrl:url,capabilities:['bulk manufacturing']},expectedVersion:0,confirm:true};
  assert.throws(()=>saveSupplierCapabilities(store,token,{...input,websiteId:'other'},actor));assert.throws(()=>saveSupplierCapabilities(store,token,{...input,confirm:false},actor));
  const saved=saveSupplierCapabilities(store,token,input,actor);assert.equal(saved.requiresNewTest,true);assert.equal(saved.activated,false);assert.equal(saved.profile.version,1);assert.notEqual(connectionRevision({...store.read(token).websites[0],accountId:'supplier'}).id,before);assert.throws(()=>saveSupplierCapabilities(store,token,input,actor),/changed/);
  const revision=store.read(token).revision,unchanged=saveSupplierCapabilities(store,token,{...input,expectedVersion:1},actor);assert.equal(unchanged.unchanged,true);assert.equal(unchanged.requiresNewTest,false);assert.equal(store.read(token).revision,revision);
 }finally{store.close();}
});

test('candidate capability ranking keeps location scope and diversifies equal candidates within its window',()=>{
 const rows=Array.from({length:30},(_,i)=>({id:'supplier-'+i,routing_priority:0,config:{baseUrl:url,supplierCountry:'BH',supplierArea:'Manama'}}));
 const a=rankSupplierCandidates(rows,request(),'buyer-a'),again=rankSupplierCandidates(rows,request(),'buyer-a'),b=rankSupplierCandidates(rows,request(),'buyer-b');assert.deepEqual(a,again);assert.notDeepEqual(a.slice(0,12).map(r=>r.id),b.slice(0,12).map(r=>r.id));assert.equal(new Set(a.map(r=>r.id)).size,30);
 const capable={id:'capable',routing_priority:0,config:{baseUrl:url,capabilityProfile:profile()}},foreign={...capable,id:'foreign',routing_priority:2};assert.equal(rankSupplierCandidates([...rows,foreign,capable],request({capabilities:['React Native']}),'buyer-a')[0].id,'capable');assert.equal(rankSupplierCandidates([...rows,foreign],request(),'buyer-a').at(-1).id,'foreign');
});
test('multilingual routing hints share the same taxonomy without inventing service capability from technology names',()=>{
 assert.ok(routingGroups({...request(),searchPhrase:'أحتاج كراسي مكتب'}).ids.includes('office_chairs'));
 assert.ok(routingGroups({...request(),searchPhrase:'Busco sillas de oficina'}).ids.includes('office_chairs'));
 assert.ok(routingGroups({...request(),searchPhrase:'ordinateur portable'}).ids.includes('laptops'));
 assert.ok(routingGroups({...request(),category:'services',searchPhrase:'تطوير تطبيقات الجوال'}).ids.includes('mobile_app_development'));
 assert.ok(routingGroups({...request(),category:'services',searchPhrase:'desarrollo de aplicaciones móviles'}).ids.includes('mobile_app_development'));
 assert.deepEqual(routingGroups({...request(),category:'services',searchPhrase:'React Native'}).ids,[]);
});
