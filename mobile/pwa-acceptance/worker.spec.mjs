import {test as base,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const test=base.extend({site:async({},use)=>{
 const assets=new Map([['/sw.js','text/javascript'],['/app.js','text/javascript'],['/role-offline.html','text/html'],['/icon.svg','image/svg+xml'],['/icons/buyer-192.png','image/png'],['/icons/seller-192.png','image/png']]);
 const files=new Map(await Promise.all([...assets.keys()].map(async path=>[path,await readFile(new URL('../../public'+path,import.meta.url))]))),requests=[];
 const server=createServer(async(request,response)=>{
  response.setHeader('Cache-Control','no-store');
  if(request.url==='/api/pwa-probe'){
   let text='';for await(const chunk of request)text+=chunk;requests.push({method:request.method,body:text});response.setHeader('Content-Type','application/json');response.end(JSON.stringify({accepted:true,privateFixture:true,method:request.method}));return;
  }
  if(files.has(request.url)){response.setHeader('Content-Type',assets.get(request.url));response.end(files.get(request.url));return;}
  response.setHeader('Content-Type','text/html');response.end('<!doctype html><title>Local worker fixture</title><h1>Local worker fixture</h1>');
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let stopped=false;const disconnect=async()=>{if(stopped)return;stopped=true;server.closeAllConnections();await new Promise(resolve=>server.close(resolve));};
 try{await use({origin:'http://127.0.0.1:'+server.address().port,requests,disconnect,assetHash:createHash('sha256').update(files.get('/app.js')).digest('hex')});}
 finally{await disconnect();}
}});

test('real worker preserves JSON APIs, excludes private responses from cache and offers offline fallback',async({page,context,site})=>{
 await page.goto(site.origin);await page.evaluate(async()=>{
  await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
 });
 const results=await page.evaluate(async()=>{
  const values=[];for(const method of ['GET','POST']){const response=await fetch('/api/pwa-probe',{method,cache:'no-store',...(method==='POST'?{headers:{'Content-Type':'application/json'},body:JSON.stringify({synthetic:true})}:{})});values.push(await response.json());}return values;
 });expect(results).toEqual([{accepted:true,privateFixture:true,method:'GET'},{accepted:true,privateFixture:true,method:'POST'}]);expect(site.requests.filter(request=>request.method==='POST')).toHaveLength(1);
 await page.evaluate(()=>fetch('/app.js').then(response=>response.text()));
 const cachedPaths=await page.evaluate(async()=>{const result=[];for(const name of await caches.keys()){const cache=await caches.open(name);for(const request of await cache.keys())result.push(new URL(request.url).pathname);}return result;});expect(cachedPaths).toContain('/app.js');expect(cachedPaths.some(path=>path.startsWith('/api/'))).toBe(false);
 // Stop the actual fixture origin as well: browser-level offline emulation
 // alone can leave Firefox worker-owned network requests online.
 await site.disconnect();await context.setOffline(true);
 const offlineHash=await page.evaluate(async()=>{const response=await fetch('/app.js'),bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer()));return [...bytes].map(byte=>byte.toString(16).padStart(2,'0')).join('');});expect(offlineHash).toBe(site.assetHash);
 for(const path of ['/buyer/mobile','/supplier/mobile']){await page.goto(site.origin+path);await expect(page.getByRole('heading',{level:1})).toContainText('currently offline');await expect(page.getByRole('link',{name:'Open Buyer app',exact:true})).toHaveAttribute('href','/buyer/mobile');}
});
