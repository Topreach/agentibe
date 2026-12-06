import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {requestClientAddress} from '../backend/src/request-origin.mjs';
import {SharedSupplierHttp} from '../backend/src/shared/supplier-http.mjs';
import {createPreviewServer} from '../scripts/dev-server.mjs';
const publicOrigin='https://agentibe.example',request=(remote,headers)=>({socket:{remoteAddress:remote},headers});
test('client IP headers are accepted only from the local canonical-host proxy and must be a single valid address',()=>{
 const headers={host:'agentibe.example','x-real-ip':'198.51.100.7'};assert.equal(requestClientAddress(request('127.0.0.1',headers),{publicOrigin}),'198.51.100.7');assert.equal(requestClientAddress(request('203.0.113.9',headers),{publicOrigin}),'203.0.113.9');assert.equal(requestClientAddress(request('127.0.0.1',{...headers,host:'other.example'}),{publicOrigin}),'127.0.0.1');assert.equal(requestClientAddress(request('127.0.0.1',{...headers,'x-real-ip':'198.51.100.7, 198.51.100.8'}),{publicOrigin}),'127.0.0.1');
});
test('shared role sign-in receives separate trusted client addresses instead of one proxy-wide limit',async()=>{
 const addresses=[],buyer={session:async()=>null,claimGuest:async()=>{},enter:async(mode,input,address)=>{addresses.push(address);return {user:{id:'synthetic-buyer'},token:'a'.repeat(64)};}},server=createPreviewServer({buyerService:buyer,roleClientAddress:req=>requestClientAddress(req,{publicOrigin})});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 try{for(const address of ['198.51.100.7','198.51.100.8']){const response=await fetch(origin+'/api/buyer-login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-Host':'agentibe.example','X-Real-IP':address},body:JSON.stringify({email:'synthetic@example.com',password:'synthetic-test-password'})});assert.equal(response.status,200);}assert.deepEqual(addresses,['198.51.100.7','198.51.100.8']);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('supplier sign-in uses the same trusted proxy address policy',async()=>{
 const addresses=[],auth={role:'supplier',store:{},session:async()=>null,enter:async(...args)=>{addresses.push(args[3]);return {user:{id:'synthetic-supplier'},token:'b'.repeat(64)};}},service=new SharedSupplierHttp({auth,drafts:{},enquiries:{},quotations:{},clientAddress:req=>requestClientAddress(req,{publicOrigin})}),server=createPreviewServer({supplierHttpService:service});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 try{const response=await fetch(origin+'/api/supplier-login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Forwarded-Host':'agentibe.example','X-Real-IP':'198.51.100.12'},body:JSON.stringify({email:'synthetic@example.com',password:'synthetic-test-password'})});assert.equal(response.status,200);assert.deepEqual(addresses,['198.51.100.12']);}finally{await new Promise(resolve=>server.close(resolve));}
});
test('Google sign-in starts use validated client addresses without contacting Google',async()=>{
 const addresses=[],server=createPreviewServer({roleClientAddress:req=>requestClientAddress(req,{publicOrigin}),googleService:{config:async()=>({configured:true}),begin:async(role,context,origin,address)=>{addresses.push(address);return {state:'A'.repeat(43),url:'https://accounts.google.com/o/oauth2/v2/auth'};}}});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 try{const response=await fetch(origin+'/api/auth/google/start?role=buyer',{headers:{'X-Forwarded-Host':'agentibe.example','X-Real-IP':'198.51.100.13'},redirect:'manual'});assert.equal(response.status,303);assert.deepEqual(addresses,['198.51.100.13']);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('public sign-in configuration failures return retryable status without provider or vault details',async()=>{
 const server=createPreviewServer({googleService:{config:async()=>{throw Error('synthetic-private-vault-detail');}}});server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 try{const response=await fetch(origin+'/api/auth/config');assert.equal(response.status,503);assert.ok(!(await response.text()).includes('synthetic-private-vault-detail'));}finally{await new Promise(resolve=>server.close(resolve));}
});
