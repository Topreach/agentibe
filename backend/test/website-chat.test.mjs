import test from 'node:test';import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {SiteChatService,SiteChatHttp} from '../src/website-chat.mjs';
const config={id:'conn-1',name:'Fixture Co',supplierCountry:'BH',supplierArea:'Manama',categories:['goods'],baseUrl:'https://supplier.example.com',siteChat:true};
const knowledge=[{topic:'warranty',label:'Warranty',text:'One year warranty on all products.',status:'supplier_claim',retrievedAt:new Date().toISOString(),sourceUrl:'https://supplier.example.com/warranty'}];
const offer={title:'Laptop',price:{amount:'1399.00',currency:'USD',basis:'per_unit'},availability:{status:'in_stock'},description:'Business laptop',source:{url:'https://supplier.example.com/item'}};
const driver={capabilities:{knowledge:true},knowledge:async()=>knowledge,search:async()=>({listings:[offer]})};
const openAi=payload=>({ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(payload)}]}]})});
function service({conn={supplierId:'s-1',websiteId:'w-1',config,driver},fetchImpl=async()=>openAi({reply:'We offer a one year warranty on all products.',grounded:true,factIds:['f0']})}={}){return new SiteChatService({connection:async()=>conn,fetchImpl,keyProvider:async()=>'key'});}
test('website assistant answers from catalog and knowledge facts only',async()=>{
 const svc=service();let sent;
 const svcSpy=new SiteChatService({connection:async()=>({supplierId:'s-1',websiteId:'w-1',config,driver}),keyProvider:async()=>'key',fetchImpl:async(url,opts)=>{sent=JSON.parse(opts.body);const ids=JSON.parse(sent.input).facts.slice(-2).map(f=>f.id);return openAi({reply:'One year warranty on all products.',grounded:true,factIds:ids});}});
 const answer=await svcSpy.reply('conn-1','Do products have a warranty?');
 assert.equal(answer.grounded,true);assert.equal(answer.reply,'One year warranty on all products.');
 assert.deepEqual(answer.sources,['https://supplier.example.com/warranty','https://supplier.example.com/item']);
 const input=JSON.parse(sent.input);
 assert.equal(input.question,'Do products have a warranty?');
 assert.ok(input.facts.length>=2&&input.facts.every(f=>f.sourceUrl.startsWith('https://supplier.example.com')));
 assert.ok(sent.instructions.includes('never invent'));});
test('opt-in is enforced and missing facts produce an honest fallback',async()=>{
 const off=service({conn:{supplierId:'s-1',websiteId:'w-1',config:{...config,siteChat:false},driver}});
 await assert.rejects(off.reply('conn-1','Hi'),{status:404});
 let called=false;const empty=new SiteChatService({connection:async()=>({supplierId:'s-1',websiteId:'w-1',config:{baseUrl:config.baseUrl,siteChat:true},driver:null}),keyProvider:async()=>'key',fetchImpl:async()=>{called=true;}});
 const answer=await empty.reply('conn-1','Do you deliver?');
 assert.equal(called,false);assert.equal(answer.grounded,false);assert.match(answer.reply,/do not have published information/);
 const unanswered=service({fetchImpl:async()=>openAi({reply:'That detail is not published.',grounded:false,factIds:[]})});
 const partial=await unanswered.reply('conn-1','Do you deliver to Jeddah?');assert.equal(partial.grounded,false);assert.deepEqual(partial.sources,[]);});
test('answer validation rejects invented fact ids, refusals and malformed output',async()=>{
 const bad=service({fetchImpl:async()=>openAi({reply:'Made up answer.',grounded:true,factIds:['f99']})});
 await assert.rejects(bad.reply('conn-1','Q?'),{status:503});
 const refused=service({fetchImpl:async()=>({ok:true,json:async()=>({status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'no'}]}]})})});
 const answer=await refused.reply('conn-1','Q?');assert.equal(answer.grounded,false);
 const incomplete=service({fetchImpl:async()=>({ok:true,json:async()=>({status:'incomplete',output:[]})})});
 await assert.rejects(incomplete.reply('conn-1','Q?'),{status:503});
 const down=service({fetchImpl:async()=>{throw Error('network');}});
 await assert.rejects(down.reply('conn-1','Q?'),{status:503});});
test('http layer pins CORS to the registered website origin and enforces method, limit and question bounds',async()=>{
 const http=new SiteChatHttp({service:service()});
 const respond=async({raw='',headers={},method='POST',limit}={})=>{const request=Readable.from(raw?[raw]:[]);request.method=method;request.url='/api/site-chat/conn-1';request.headers=headers;let status,body,head;const json=(res,s,data,cors)=>{status=s;head=cors;res.end(JSON.stringify(data));};const response={writeHead(s,h){status=s;head=h;},end(b){body=b?JSON.parse(b):null;}};const handled=await http.handle(request,response,{json,body:async()=>JSON.parse(raw),limit});return {handled,status,body,head};};
 const good={'content-type':'application/json',origin:'https://supplier.example.com'},raw=JSON.stringify({question:'Warranty?'});
 const ok=await respond({raw,headers:good,limit:async()=>true});
 assert.equal(ok.status,200);assert.equal(ok.head['Access-Control-Allow-Origin'],'https://supplier.example.com');assert.equal(ok.body.grounded,true);
 const preflight=await respond({headers:good,method:'OPTIONS',limit:async()=>true});assert.equal(preflight.status,204);assert.equal(preflight.head['Access-Control-Allow-Origin'],'https://supplier.example.com');
 assert.equal((await respond({raw,headers:{...good,origin:'https://evil.example.com'},limit:async()=>true})).status,403);
 assert.equal((await respond({raw,headers:{'content-type':'text/plain'},limit:async()=>true})).status,415);
 assert.equal((await respond({raw,headers:good,method:'GET',limit:async()=>true})).status,405);
 assert.equal((await respond({raw,headers:good,limit:async()=>false})).status,429);
 assert.equal((await respond({raw:JSON.stringify({question:'x'.repeat(501)}),headers:good,limit:async()=>true})).status,400);
 const other=Readable.from([]);other.method='GET';other.url='/api/other';other.headers={};assert.equal(await http.handle(other,{},{}),false);});
test('http layer rejects disabled connections and unknown ids',async()=>{
 const http=new SiteChatHttp({service:service({conn:{supplierId:'s-1',websiteId:'w-1',config:{...config,siteChat:false},driver}})});
 const request=Readable.from(['{}']);request.method='POST';request.url='/api/site-chat/conn-1';request.headers={'content-type':'application/json'};let status;
 const handled=await http.handle(request,{end(){}},{json:(res,s)=>{status=s;},body:async()=>({})});assert.equal(handled,true);assert.equal(status,404);
 const bad=Readable.from(['{}']);bad.method='POST';bad.url='/api/site-chat/a%20b';bad.headers={'content-type':'application/json'};let status2;
 await http.handle(bad,{end(){}},{json:(res,s)=>{status2=s;},body:async()=>({})});assert.equal(status2,404);});
