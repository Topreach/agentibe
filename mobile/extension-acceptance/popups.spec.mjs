import {test as base,expect,chromium} from '@playwright/test';
import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,sep} from 'node:path';

const test=base.extend({extension:async({},use,info)=>{
 const role=info.project.name,source=fileURLToPath(new URL('../../extensions/'+role+'/',import.meta.url)),dir=info.outputPath('unpacked'),profile=info.outputPath('profile');
 const outputRoot=resolve(info.outputDir);if(![dir,profile].every(path=>resolve(path).startsWith(outputRoot+sep)))throw Error('Extension fixtures must stay inside their generated test output.');
 await mkdir(dir,{recursive:true});await cp(source,dir,{recursive:true});
 if(role==='buyer'){
  // A fixture-only worker exposes the generated runtime ID; production popup
  // HTML, JavaScript, CSS and permissions are copied without modification.
  const manifest=JSON.parse(await readFile(dir+'/manifest.json','utf8'));manifest.background={service_worker:'fixture-worker.js'};
  await writeFile(dir+'/manifest.json',JSON.stringify(manifest));await writeFile(dir+'/fixture-worker.js','globalThis.agentibeTestDiscovery=true;');
 }
 const requests=[],alerts=[{id:'synthetic-alert',title:'Synthetic <b>alert</b>',detail:'Fixture enquiry only.',at:'2026-12-29T00:00:00Z',read:false}];
 const server=createServer((request,response)=>{
  requests.push({path:request.url,method:request.method,authorized:request.headers.authorization==='Bearer fixture-readonly-token'});
  response.setHeader('Access-Control-Allow-Origin','*');response.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');response.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  if(request.method==='OPTIONS'){response.writeHead(204);response.end();return;}
  if(request.url.startsWith('/api/')){
   response.setHeader('Content-Type','application/json');if(request.headers.authorization!=='Bearer fixture-readonly-token'){response.writeHead(401);response.end(JSON.stringify({error:'Fixture credentials required.'}));return;}
   response.end(JSON.stringify(request.url==='/api/devices/alerts'?{notifications:alerts,unreadCount:1}:{disconnected:true}));return;
  }
  response.setHeader('Content-Type','text/html');response.end('<!doctype html><title>Synthetic extension destination</title><h1>Local fixture destination</h1>');
 });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+server.address().port;
 let context;
 try{
  context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,viewport:{width:400,height:800},args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
  await context.tracing.start({screenshots:true,snapshots:true});
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker'),extensionOrigin='chrome-extension://'+new URL(worker.url()).host;
  await worker.evaluate(origin=>chrome.storage.local.set({preferredOrigin:origin}),origin);
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto(extensionOrigin+'/popup.html');
  await use({role,context,worker,page,origin,requests,errors,alerts});
  expect(errors).toEqual([]);
 }finally{
  if(context){await context.tracing.stop(info.status!==info.expectedStatus?{path:info.outputPath('trace.zip')}:{});await context.close();}
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
  for(const path of [profile,dir])await rm(path,{recursive:true,force:true,maxRetries:3,retryDelay:100});
 }
}});

test('installed extension opens the correct role and rejects an unsafe website origin',async({extension})=>{
 const {page,role,worker,origin}=extension;
 await expect(page.locator('#brand')).toHaveText(role==='buyer'?'Agentibe Buyer Bot':'Agentibe Seller Bot');await expect(page.locator('h1')).toBeVisible();
 expect(await page.locator('img.mark').evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
 await page.getByText('Agentibe connection',{exact:true}).click();await page.getByLabel('Agentibe website address',{exact:true}).fill('https://private@example.com');await page.getByRole('button',{name:'Save website',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Use your HTTPS Agentibe website origin');expect(await worker.evaluate(async()=>(await chrome.storage.local.get('preferredOrigin')).preferredOrigin)).toBe(origin);
});

test('buyer handoff encodes its request and seller refresh/disconnect use the read-only device credential',async({extension})=>{
 const {role,page,context,worker,origin,requests,alerts}=extension;
 if(role==='buyer'){
  const request='Find 30 phone sellers in Bahrain, budget BHD 30 & compare quality';await page.getByLabel('Your buying request',{exact:true}).fill(request);
  const opened=context.waitForEvent('page');await page.getByRole('button',{name:/Continue in Buyer Bot/}).click();const tab=await opened;await tab.waitForLoadState();
  const destination=new URL(tab.url());expect(destination.origin).toBe(origin);expect(destination.pathname).toBe('/buy');expect(new URLSearchParams(destination.hash.slice(1)).get('request')).toBe(request);expect(requests.some(request=>request.method==='POST')).toBe(false);return;
 }
 await worker.evaluate(({origin,alerts})=>chrome.storage.local.set({sellerConnection:{origin,token:'fixture-readonly-token',id:'fixture-device',companyEmail:'synthetic@example.com'},sellerAlerts:alerts,sellerUnread:1,sellerSeen:alerts.map(alert=>alert.id),sellerSeeded:true,sellerStatus:'Connected'}),{origin,alerts});await page.reload();
 await expect(page.getByRole('heading',{name:'Your supplier inbox.',exact:true})).toBeVisible();await expect(page.locator('#account')).toHaveText('synthetic@example.com');await expect(page.locator('#alerts')).toContainText('Synthetic <b>alert</b>');await expect(page.locator('#alerts b')).toHaveCount(0);
 await page.getByRole('button',{name:'Refresh alerts',exact:true}).click();await expect(page.getByRole('status')).toHaveText('Alerts updated.');expect(requests.some(request=>request.path==='/api/devices/alerts'&&request.authorized)).toBe(true);
 await page.getByRole('button',{name:'Disconnect',exact:true}).click();await expect(page.getByRole('button',{name:'Connect Seller alerts',exact:true})).toBeVisible();expect(requests.some(request=>request.path==='/api/devices/disconnect'&&request.authorized)).toBe(true);expect(await worker.evaluate(async()=>(await chrome.storage.local.get('sellerConnection')).sellerConnection)).toBeUndefined();
});
