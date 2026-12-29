import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
import {createPreviewServer} from '../scripts/dev-server.mjs';

test('branded public assets load through the supported static routes',async()=>{
 const server=createPreviewServer();server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const origin='http://127.0.0.1:'+server.address().port;for(const path of ['/brand.css','/agentibe-logo.png','/agentibe-logo-icon.png','/icon.svg']){const r=await fetch(origin+path);assert.equal(r.status,200,path);assert.ok((await r.arrayBuffer()).byteLength>100);}
 for(const path of ['/','/buy','/supply','/apps','/privacy']){const r=await fetch(origin+path),html=await r.text();assert.match(html,/href="\/brand.css"/);assert.match(html,/agentibe-logo.png/);}
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test('role apps and extensions use matching Agentibe AI master exports',async()=>{
 const root=new URL('../',import.meta.url),read=path=>readFile(new URL(path,root));
 const square=await read('public/agentibe-logo-icon.png');assert.equal(square.readUInt32BE(16),512);assert.equal(square.readUInt32BE(20),512);
 for(const role of ['buyer','seller']){
  assert.equal(hash(await read('public/icons/'+role+'-512.png')),hash(square));
  const ios=await read('mobile/'+role+'/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');assert.equal(ios.readUInt32BE(16),1024);assert.equal(ios.readUInt32BE(20),1024);
  assert.equal(ios[25],2);assert.equal(hash(await read('expo-preview/'+role+'/assets/icon.png')),hash(ios));
  for(const size of [16,32,48,128]){const icon=await read('extensions/'+role+'/icons/icon'+size+'.png');assert.equal(icon.readUInt32BE(16),size);assert.equal(icon.readUInt32BE(20),size);}
 }
});
