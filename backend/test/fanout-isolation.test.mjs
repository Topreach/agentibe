import test from 'node:test';import assert from 'node:assert/strict';import {retrieve} from '../src/engine.mjs';
test('twelve-supplier fan-out aborts three stalled suppliers and retains all nine successful responses',async()=>{
 let aborted=0;const drivers=Array.from({length:12},(_,i)=>({id:'supplier-'+i,authorized:true,categories:['goods'],supplierCountry:'BH',supplierArea:'Manama',search:async(_request,{signal})=>i<9?{listings:[]}:new Promise(()=>signal.addEventListener('abort',()=>aborted++,{once:true}))}));
 const result=await retrieve({category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',searchPhrase:'chair',quantity:1,mode:'Retail'},drivers,{timeoutMs:30});assert.equal(result.status,'partial');assert.equal(result.attempts.filter(a=>a.status==='success').length,9);assert.equal(result.attempts.filter(a=>a.status==='timeout').length,3);assert.equal(aborted,3);
});
