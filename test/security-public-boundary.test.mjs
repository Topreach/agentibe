import test from 'node:test';import assert from 'node:assert/strict';import {once} from 'node:events';
import {createPreviewServer} from '../scripts/dev-server.mjs';
test('private configuration, source, databases and transfer artifacts are not public routes',async()=>{
 const server=createPreviewServer();server.listen(0,'127.0.0.1');await once(server,'listening');const origin='http://127.0.0.1:'+server.address().port;
 try{
  for(const path of ['/.env','/.env.example','/.env.local','/.git/config','/work/accounts.json','/work/ai-source.json','/work/transfer/agentibe-ubuntu-candidate.zip','/backend/src/shared/credentials.mjs','/scripts/shared-server.mjs','/%2e%2e/.env','/public/../.env']){
   const response=await fetch(origin+path,{redirect:'manual'});assert([403,404].includes(response.status),path+' must not be exposed');await response.arrayBuffer();
  }
  const page=await fetch(origin+'/buy');assert.equal(page.status,200);assert.equal(page.headers.get('x-content-type-options'),'nosniff');assert.equal(page.headers.get('referrer-policy'),'no-referrer');assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(page.headers.get('content-security-policy'),/object-src 'none'/);assert.match(page.headers.get('cache-control'),/no-store/);await page.arrayBuffer();
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
