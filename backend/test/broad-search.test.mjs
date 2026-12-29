import test from 'node:test';import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {retrieve,comparison} from '../src/engine.mjs';
import {shortlistSearchResults,platformLimitedAttempt} from '../src/search-policy.mjs';
const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',quantity:1,mode:'Retail',searchPhrase:'phone'};
const listing=(i,extra={})=>({id:'offer-'+i,category:'goods',transaction:'buy',title:'Phone '+i,supplier:{id:'supplier-'+i,name:'Shop '+i,country:'BH',area:'Manama'},price:{amount:100-i,currency:'BHD',basis:'per_unit'},attributes:{},source:{connectionId:'connection-'+i,url:'https://supplier-'+i+'.example/phone',retrievedAt:'2026-12-29T00:00:00Z'},...extra});
const driver=(i,search)=>({id:'connection-'+i,authorized:true,categories:['goods'],supplierCountry:'BH',supplierArea:'Manama',search});

test('one hundred source searches are bounded to eight in flight and the final twelve include late-arriving better offers',async()=>{
 let active=0,peak=0,calls=0;const drivers=Array.from({length:100},(_,i)=>driver(i,async()=>{calls++;active++;peak=Math.max(peak,active);await delay(2);active--;return {listings:[listing(i)]};}));
 const result=await retrieve(request,drivers);assert.equal(calls,100);assert.equal(peak,8);assert.equal(result.attempts.length,100);assert.equal(result.searchCoverage.respondedConnections,100);
 shortlistSearchResults(result);const offers=result.comparisons.flatMap(g=>g.offers);assert.equal(offers.length,12);assert.equal(result.selection.candidateOffers,100);assert.equal(result.selection.candidateSuppliers,100);assert.deepEqual(offers.map(o=>o.price.amount),Array.from({length:12},(_,i)=>i+1));assert(offers.some(o=>o.id==='offer-99'));assert.equal(result.selection.omittedOffers,88);
});

test('a fifty-source budget is honoured and further eligible sources are disclosed',async()=>{
 let calls=0;const result=await retrieve(request,Array.from({length:100},(_,i)=>driver(i,async()=>{calls++;return [listing(i)];})),{maxConnections:50});assert.equal(calls,50);assert.equal(result.searchCoverage.omittedConnections,50);shortlistSearchResults(result);assert.equal(result.selection.shownOffers,12);
});

test('search deadline aborts in-flight work, leaves the queue uncontacted and does not attribute platform limits to supplier health',async()=>{
 let calls=0,aborted=0;const drivers=Array.from({length:100},(_,i)=>driver(i,async(_request,{signal})=>{calls++;return new Promise(()=>signal.addEventListener('abort',()=>aborted++,{once:true}));}));
 const started=Date.now(),result=await retrieve(request,drivers,{timeoutMs:100,deadlineMs:20,concurrency:2});assert.equal(calls,2);assert.equal(aborted,2);assert.equal(result.searchCoverage.notAttemptedConnections,98);assert(result.attempts.every(a=>platformLimitedAttempt(a.status)));assert(Date.now()-started<500);
});

test('per-supplier timeouts preserve all other responses across a broad search',async()=>{
 const drivers=Array.from({length:100},(_,i)=>driver(i,async(_request,{signal})=>i%33===0?new Promise(()=>signal.addEventListener('abort',()=>{},{once:true})):({listings:[listing(i)]})));
 const result=await retrieve(request,drivers,{timeoutMs:8});assert.equal(result.status,'partial');assert.equal(result.attempts.filter(a=>a.status==='success').length,96);assert.equal(result.attempts.filter(a=>a.status==='timeout').length,4);shortlistSearchResults(result);assert.equal(result.selection.shownOffers,12);
});

test('a good offer beyond a source first five is retained before the shortlist is ranked',async()=>{
 const offers=Array.from({length:100},(_,i)=>listing(i,{supplier:{id:'same-shop',name:'Shop',country:'BH',area:'Manama'}}));
 const result=await retrieve(request,[driver(0,async()=>({listings:offers}))]);assert.equal(result.attempts[0].coverage.returnedByAdapter,100);assert.equal(result.attempts[0].coverage.retainedForComparison,5);shortlistSearchResults(result);assert.equal(result.selection.shownOffers,5);assert.equal(result.comparisons[0].offers[0].id,'offer-99');
});

test('known price conflicts are excluded while missing charges and incomparable currencies stay explicit',()=>{
 const query={...request,requirements:{budget:{amount:30,currency:'BHD',basis:'total_sale'}}},result={comparisons:comparison([listing(0,{price:{amount:40,currency:'BHD',basis:'per_unit'}}),listing(1,{price:{amount:25,currency:'BHD',basis:'per_unit'}}),listing(2,{price:{amount:1,currency:'USD',basis:'per_unit'}})],query)};
 shortlistSearchResults(result);assert.equal(result.selection.excludedConflictingOffers,1);assert.equal(result.selection.shownOffers,2);assert.equal(result.comparisons.flatMap(g=>g.offers).some(o=>o.id==='offer-0'),false);assert.equal(result.comparisons[0].offers[0].requirementMatch.unconfirmed,1);assert.match(result.selection.notice,/different currencies/);
});

test('stronger requirement evidence is not displaced by weaker matches for supplier diversity',()=>{
 const offers=Array.from({length:12},(_,i)=>({...listing(i),supplier:{id:'strong',name:'Strong',country:'BH',area:'Manama'},requirementMatch:{conflicts:0,unconfirmed:0,matched:2,rows:[]}}));offers.push({...listing(99),requirementMatch:{conflicts:0,unconfirmed:1,matched:0,rows:[]}});
 const result=shortlistSearchResults({comparisons:[{offers}]});assert.equal(result.selection.shownOffers,12);assert.equal(result.selection.shownSuppliers,1);assert(result.comparisons[0].offers.every(o=>o.supplier.id==='strong'));
});

test('equal-evidence choices diversify suppliers, duplicate source offers do not consume shortlist slots',()=>{
 const many=Array.from({length:20},(_,i)=>({...listing(i),supplier:{id:'same',name:'Same shop',country:'BH',area:'Manama'}})),others=Array.from({length:12},(_,i)=>listing(i+50));
 const result=shortlistSearchResults({comparisons:[{offers:[...many,...others,others[0]]}]});assert.equal(result.selection.candidateOffers,32);assert.equal(result.selection.shownOffers,12);assert.equal(result.selection.shownSuppliers,12);
});

test('all-conflicting results produce an empty explained shortlist instead of false matches',()=>{
 const result=shortlistSearchResults({comparisons:[{offers:[{...listing(1),requirementMatch:{conflicts:1,unconfirmed:0,matched:0,rows:[]}}]}]});assert.deepEqual(result.comparisons,[]);assert.equal(result.selection.excludedConflictingOffers,1);
});

test('invalid concurrency, source limits and result limits fail before any external request',async()=>{
 for(const options of [{maxConnections:101},{maxConnections:0},{concurrency:100},{deadlineMs:100000}])await assert.rejects(retrieve(request,[],options));assert.throws(()=>shortlistSearchResults({comparisons:[]},{limit:100}));
});
