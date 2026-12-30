import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {gunzipSync} from 'node:zlib';import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {acceptsGzip,loadStaticAsset} from '../backend/src/static-delivery.mjs';
import {createPreviewServer} from '../scripts/dev-server.mjs';
test('gzip negotiation respects explicit opt-out even with wildcard',()=>{assert.equal(acceptsGzip('gzip, deflate'),true);assert.equal(acceptsGzip('gzip;q=0,*;q=1'),false);assert.equal(acceptsGzip('br,*;q=0.5'),true);assert.equal(acceptsGzip('gzip;q=invalid'),false);assert.equal(acceptsGzip(),false);});
test('bounded asset reader shares concurrent reads and invalidates changed files',async()=>{const dir=await mkdtemp(join(tmpdir(),'agentibe-assets-')),file=join(dir,'asset.js');try{await writeFile(file,'first');const [a,b]=await Promise.all([loadStaticAsset(file),loadStaticAsset(file)]);assert.equal(a,b);assert.equal((await loadStaticAsset(file)),a);await writeFile(file,'second version');const changed=await loadStaticAsset(file);assert.notEqual(changed.etag,a.etag);assert.equal(changed.data.toString(),'second version');}finally{await rm(dir,{recursive:true,force:true});}});
function get(base,path,headers={},method='GET'){return new Promise((resolve,reject)=>{const req=http.request(base+path,{headers,method},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));});req.on('error',reject);req.end();});}
test('homepage movie supports seeking, conditional requests and bounded byte ranges',async()=>{
 const server=createPreviewServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,path='/media/agentibe-overview-v2.mp4';try{
  const all=await get(base,path);assert.equal(all.status,200);assert.equal(all.headers['content-type'],'video/mp4');assert.equal(all.headers['accept-ranges'],'bytes');assert.ok(all.body.length>100000);assert.match(all.headers['cache-control'],/s-maxage/);
  const part=await get(base,path,{Range:'bytes=100-199'});assert.equal(part.status,206);assert.equal(part.headers['content-range'],'bytes 100-199/'+all.body.length);assert.deepEqual(part.body,all.body.subarray(100,200));
  const suffix=await get(base,path,{Range:'bytes=-20'});assert.equal(suffix.status,206);assert.deepEqual(suffix.body,all.body.subarray(-20));
  for(const range of ['bytes=999999999-','bytes=5-4','bytes=-0','bytes=0-1,5-6']){const bad=await get(base,path,{Range:range});assert.equal(bad.status,416);assert.equal(bad.body.length,0);assert.equal(bad.headers['content-range'],'bytes */'+all.body.length);}
  const stale=await get(base,path,{Range:'bytes=0-9','If-Range':'"old-version"'});assert.equal(stale.status,200);assert.equal(stale.body.length,all.body.length);
  const unchanged=await get(base,path,{'If-None-Match':all.headers.etag});assert.equal(unchanged.status,304);assert.equal(unchanged.body.length,0);
  const head=await get(base,path,{Range:'bytes=0-9'},'HEAD');assert.equal(head.status,200);assert.equal(head.body.length,0);assert.equal(Number(head.headers['content-length']),all.body.length);
  const captions=await get(base,'/media/agentibe-overview-en-v2.vtt');assert.match(captions.headers['content-type'],/^text\/vtt/);assert.match(captions.body.toString(),/^WEBVTT/);
  assert.equal((await get(base,path,{},'POST')).status,405);
 }finally{await new Promise(r=>server.close(r));}
});
test('HTTP gzip, revalidation, HEAD and private pages preserve content and cache boundaries',async()=>{const server=createPreviewServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{
 const plain=await get(base,'/app.js'),gzip=await get(base,'/app.js',{'Accept-Encoding':'gzip'});assert.equal(gzip.status,200);assert.equal(gzip.headers['content-encoding'],'gzip');assert.deepEqual(gunzipSync(gzip.body),plain.body);assert.ok(gzip.body.length<plain.body.length/3);assert.match(gzip.headers.vary,/Accept-Encoding/);assert.notEqual(gzip.headers.etag,plain.headers.etag);
 const conditional=await get(base,'/app.js',{'Accept-Encoding':'gzip','If-None-Match':gzip.headers.etag});assert.equal(conditional.status,304);assert.equal(conditional.body.length,0);
 const weak=await get(base,'/app.js',{'If-None-Match':'W/'+plain.headers.etag});assert.equal(weak.status,304);
 const identity=await get(base,'/app.js',{'Accept-Encoding':'gzip;q=0,*;q=1'});assert.equal(identity.headers['content-encoding'],undefined);assert.deepEqual(identity.body,plain.body);
 const head=await get(base,'/app.js',{'Accept-Encoding':'gzip'},'HEAD');assert.equal(head.body.length,0);assert.equal(Number(head.headers['content-length']),gzip.body.length);
 for(const path of ['/','/buy','/supply','/sw.js','/api/integrations/payments/disabled']){const r=await get(base,path,{'Accept-Encoding':'gzip'});assert.equal(r.headers['cache-control'],'no-store');assert.equal(r.headers.etag,undefined);}
 const buyer=await get(base,'/buy',{'Accept-Encoding':'gzip'}),supplier=await get(base,'/supply',{'Accept-Encoding':'gzip'});assert.match(gunzipSync(buyer.body).toString(),/data-role="buyer"/);assert.match(gunzipSync(supplier.body).toString(),/data-role="supplier"/);
 const image=await get(base,'/buyer-home.jpg');assert.equal(image.headers['content-type'],'image/jpeg');assert.equal(image.headers['content-encoding'],undefined);assert.equal(image.body[0],255);
 }finally{await new Promise(r=>server.close(r));}});
