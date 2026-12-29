import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {chromium} from '../mobile/node_modules/playwright-core/index.mjs';
import {createPreviewServer} from './dev-server.mjs';
import {roleAssets} from '../backend/src/role-assets.mjs';

// Capture the real anonymous /buy route, using its normal HTML, styles and JS.
// No fixture UI, signed-in session, external requests or submitted buyer requests.
const root=new URL('../',import.meta.url),server=createPreviewServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.AGENTIBE_BROWSER_CHANNEL?{channel:process.env.AGENTIBE_BROWSER_CHANNEL}:{})});
 for(const [name,width,height]of [['desktop',1440,1000],['phone',390,844]]){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin&&route.request().method()==='GET'?route.continue():route.abort());
  await page.goto(origin+'/buy');await page.locator('#buyer-chat-message').waitFor();
  await page.evaluate(async()=>{await document.fonts.ready;for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));});
  if(errors.length)throw Error('Buyer preview capture encountered an application error.');
  await page.screenshot({path:fileURLToPath(new URL('public/buyer-workspace-preview-'+name+'.png',root))});
  await page.close();
 }
 const html=roleAssets(await readFile(new URL('public/app.html',root),'utf8'),'buyer');
 const linked=[...html.matchAll(/(?:src|href)="\/([-a-z0-9]+\.(?:js|css))(?:\?[^\"]*)?"/g)].map(match=>'public/'+match[1]);
 const paths=[...new Set(['public/app.html',...linked,'backend/src/role-assets.mjs','scripts/capture-buyer-preview.mjs'])];
 const sources=await Promise.all(paths.map(async path=>({path,sha256:createHash('sha256').update((await readFile(new URL(path,root),'utf8')).replaceAll('\r\n','\n')).digest('hex')})));
 for(const image of ['furniture','electronics','development','home']){const path='public/buyer-'+image+'.jpg';sources.push({path,encoding:'binary',sha256:createHash('sha256').update(await readFile(new URL(path,root))).digest('hex')});}
 for(const path of ['public/agentibe-logo.png','public/agentibe-logo-icon.png'])sources.push({path,encoding:'binary',sha256:createHash('sha256').update(await readFile(new URL(path,root))).digest('hex')});
 await writeFile(new URL('public/buyer-workspace-preview.json',root),JSON.stringify({route:'/buy',capture:'anonymous actual application; no submitted requests',sources},null,2)+'\n');
 console.log('Captured the actual Buyer Bot desktop/phone screens and recorded source hashes.');
}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
