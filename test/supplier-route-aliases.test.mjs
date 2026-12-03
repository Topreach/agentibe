import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agentibe-route-test-'));process.env.AGENTIBE_AUTH_DB=join(dir,'auth.sqlite');
const {createPreviewServer}=await import('../scripts/dev-server.mjs');
test('supplier entry aliases and trailing page slashes resolve without bypassing protected routes',async()=>{const server=createPreviewServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;try{
 for(const path of ['/supplier','/supplier/','/supply/']){const r=await fetch(base+path+'?from=home',{redirect:'manual'});assert.equal(r.status,307);assert.equal(r.headers.get('location'),'/supply?from=home');assert.equal(r.headers.get('cache-control'),'no-store');const page=await fetch(base+path);assert.equal(page.status,200);assert.match(await page.text(),/data-role="supplier"/);}
 for(const path of ['/supply','/supplier/login','/supplier/register','/supplier/password','/supplier/api-guide']){const page=await fetch(base+path);assert.equal(page.status,200,path);assert.match(page.headers.get('content-type'),/text\/html/);}
 for(const path of ['/supplier/devices','/supplier/connect-node','/supplier/connect-wordpress','/supplier/mobile']){const gate=await fetch(base+path,{redirect:'manual'});assert.equal(gate.status,303,path);assert.match(gate.headers.get('location'),/^\/supplier\/login/);}
 const head=await fetch(base+'/supplier/',{method:'HEAD',redirect:'manual'});assert.equal(head.status,307);assert.equal(await head.text(),'');
 const login=await fetch(base+'/supplier/login/');assert.equal(login.status,200);assert.match(await login.text(),/data-auth-page="true"/);
 const dashboard=await fetch(base+'/supplier/dashboard/',{redirect:'manual'});assert.equal(dashboard.status,307);assert.equal(dashboard.headers.get('location'),'/supplier/dashboard');const gate=await fetch(base+dashboard.headers.get('location'),{redirect:'manual'});assert.equal(gate.status,303);assert.equal(gate.headers.get('location'),'/supplier/login');
 assert.equal((await fetch(base+'/supplier/not-a-page/')).status,404);assert.equal((await fetch(base+'/api/not-a-route/')).status,404);assert.equal((await fetch(base+'/supplier/',{method:'POST',redirect:'manual'})).status,405);
 const visits=await Promise.all(Array.from({length:40},()=>fetch(base+'/supplier/')));assert.ok(visits.every(r=>r.status===200));
 }finally{await new Promise(r=>server.close(r));}});
