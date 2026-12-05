import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {CommerceRuntime} from '../backend/src/commerce.mjs';
const count=Number(process.argv[2]||100000);
if(!Number.isInteger(count)||count<10000||count>1000000)throw Error('Use 10,000–1,000,000 synthetic suppliers.');
const runtime=new CommerceRuntime({accounts:{},dashboard:{notice(){}},siteReader:()=>null});
try{
 const started=performance.now();
 runtime.db.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<${count}) INSERT INTO commerce_connections SELECT printf('supplier-%07d',i),printf('account-%07d',i),printf('website-%07d',i),'primary','BH','manama',1,json_object('id',printf('supplier-%07d',i),'ownerAccountId',printf('account-%07d',i),'name','Synthetic supplier','type','agentibe-v2','supplierCountry','BH','supplierArea','manama','categories',json('["goods"]'),'productGroupIds',json(CASE WHEN i%10000=0 THEN '["laptops"]' ELSE '["phones"]' END)),'synthetic','fixture','fixture' FROM n`);
 const insertedMs=performance.now()-started;
 const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'BH',searchArea:'Manama',searchPhrase:'laptop',quantity:1,mode:'Retail'},times=[];
 let sample;
 for(let i=0;i<500;i++){const at=performance.now();sample=runtime.routing.query(request);times.push(performance.now()-at);}
 assert.equal(sample.rows.length,Math.min(100,Math.floor(count/10000)));assert.ok(sample.rows.every(r=>Number(r.id.split('-')[1])%10000===0));
 const plan=runtime.db.prepare('EXPLAIN QUERY PLAN '+sample.sql).all(...sample.params).map(r=>r.detail);assert.ok(plan.some(p=>p.includes('supplier_routing_local')));
 times.sort((a,b)=>a-b);console.log(JSON.stringify({scope:'Synthetic in-memory registry routing only; no supplier calls, HTTP load, AI, enquiry writes or multi-server test',suppliers:count,queries:times.length,insertedMs:Math.round(insertedMs),p50Ms:times[249],p95Ms:times[474],p99Ms:times[494],selected:sample.rows.length,indexVerified:true,plan,groups:sample.groups,rssMiB:Math.round(process.memoryUsage().rss/1048576)},null,2));
}finally{runtime.close();}
