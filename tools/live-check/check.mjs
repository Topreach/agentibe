import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {checkedOrigin,allowedRequest,publicPages} from './policy.mjs';
async function bounded(promise,ms){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>{const error=Error('Check timed out');error.name='TimeoutError';reject(error);},ms);})]);}finally{clearTimeout(timer);}}

export async function checkLive({origin='https://agentibe.com',output='agentibe-live-report.json',allowLocal=false,quick=false,onProgress=()=>{}}={}){
 origin=checkedOrigin(origin,{allowLocal});
 const report={checkedAt:new Date().toISOString(),origin,readOnly:true,complete:false,scope:'Anonymous public pages, rendering/accessibility, public readiness and media delivery. No login, supplier activation, AI requests, email, payment, native device or load testing.',checks:[],warnings:[],blockedWrites:0,thirdPartyRequestsBlocked:0};
 output=resolve(output);await mkdir(dirname(output),{recursive:true});
 async function save(){report.passed=report.checks.filter(c=>c.status==='passed').length;report.actionRequired=report.checks.length-report.passed;report.status=report.complete?(report.actionRequired?'action_required':'passed'):'in_progress';await writeFile(output,JSON.stringify(report,null,2)+'\n',{mode:0o600});}
 const add=(path,name,pass,details={})=>report.checks.push({path,name,status:pass?'passed':'action_required',...details});
 async function get(path,{method='GET',headers={}}={}){
  return fetch(origin+path,{method,headers,redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(15000)});
 }
 for(const path of ['/health/live','/health/ready'])try{
  const response=await get(path);let data={};try{data=await response.json();}catch{}
  const ready=path.endsWith('/ready');
  add(path,'Health endpoint',response.ok&&(!ready||data.status==='ready'&&data.storage==='postgres'&&data.schemaVersion===5),{httpStatus:response.status,health:{status:data.status??null,storage:data.storage??null,schemaVersion:data.schemaVersion??null,productionReleaseApproved:data.productionReleaseApproved??null}});
  if(ready&&data.productionReleaseApproved===false)report.warnings.push('The deployment reports that production release approval is still false.');
 }catch{add(path,'Health endpoint',false,{error:'Request failed or timed out'});}
 try{const response=await get('/media/agentibe-overview-v2.mp4',{headers:{Range:'bytes=0-15'}});const reader=response.body?.getReader();await reader?.cancel();add('/media/agentibe-overview-v2.mp4','Video byte-range delivery',response.status===206&&/^bytes 0-15\//.test(response.headers.get('content-range')||''),{httpStatus:response.status});}catch{add('/media/agentibe-overview-v2.mp4','Video byte-range delivery',false);}
 for(const path of ['/api/admin/configuration','/api/supplier-dashboard'])try{
  const response=await get(path);await response.body?.cancel();
  add(path,'Anonymous access is refused',[401,403].includes(response.status),{httpStatus:response.status});
 }catch{add(path,'Anonymous access is refused',false,{error:'Request failed or timed out'});}
 await save();const {chromium}=await import('playwright');
 const axe=await readFile(new URL('./node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
 let browser;
 try{browser=await chromium.launch({headless:true});for(const viewport of quick?[{width:1440,height:900}]:[{width:1440,height:900},{width:320,height:740}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block',acceptDownloads:false});
  await context.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
  await context.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin===origin&&url.pathname==='/__agentibe_live_axe.js'&&request.method()==='GET')return route.fulfill({contentType:'text/javascript',body:axe});
   if(!['GET','HEAD'].includes(request.method()))report.blockedWrites++;
   if(url.origin!==origin)report.thirdPartyRequestsBlocked++;
   return allowedRequest(request.url(),request.method(),origin)?route.continue():route.abort();
  });
  for(const path of quick?['/','/buy','/supply','/supplier/login']:publicPages){
   const page=await context.newPage(),errors=[],started=Date.now();let httpStatus=null,stage='navigation';
   page.on('pageerror',error=>errors.push(error.name||'Error'));
   try{
    const response=await page.goto(origin+path,{waitUntil:'domcontentloaded',timeout:25000});
    httpStatus=response?.status()??null;stage='visible_heading';
    await page.locator('main h1:visible, main h2:visible').first().waitFor({state:'visible',timeout:10000});
    stage='accessibility';
    await page.addScriptTag({url:origin+'/__agentibe_live_axe.js'});
    const findings=await bounded(page.evaluate(async()=>{
     const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});
     return {horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,headingCount:document.querySelectorAll('h1').length,accessibility:result.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})),brokenLocalImages:[...document.images].filter(i=>i.src.startsWith(location.origin)&&i.complete&&!i.naturalWidth).map(i=>new URL(i.src).pathname)};
    }),20000);
    add(path,'Public browser page',response?.status()===200&&errors.length===0&&!findings.horizontalOverflow&&findings.headingCount===1&&findings.accessibility.length===0&&findings.brokenLocalImages.length===0,{viewport:viewport.width,httpStatus:response?.status()??null,durationMs:Date.now()-started,javascriptErrorTypes:errors,...findings});
   }catch(error){add(path,'Public browser page',false,{viewport:viewport.width,httpStatus,stage,durationMs:Date.now()-started,error:error.name==='TimeoutError'?'Navigation, heading or browser operation timed out':'Browser check could not complete',javascriptErrorTypes:errors});}
   finally{await bounded(page.close(),10000);await save();onProgress({path,viewport:viewport.width,status:report.checks.at(-1).status});}
  }await context.close();
 }}catch{add('/','Browser startup or run',false,{error:'Browser could not run. Check browser installation and operating-system dependencies.'});}finally{await browser?.close();}
 report.complete=true;
 report.warnings.push('Real supplier onboarding, AI quality, email receipt, OAuth, payments, signed phone apps and monitoring require separate acceptance.');
 await save();
 return {status:report.status,passed:report.passed,actionRequired:report.actionRequired,report:output};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const {values}=parseArgs({options:{origin:{type:'string',default:'https://agentibe.com'},output:{type:'string',default:'agentibe-live-report.json'},'allow-local':{type:'boolean',default:false},quick:{type:'boolean',default:false}}});const result=await checkLive({origin:values.origin,output:values.output,allowLocal:values['allow-local'],quick:values.quick,onProgress:check=>console.log(`${check.viewport}px ${check.path}: ${check.status}`)});console.log(JSON.stringify(result,null,2));if(result.actionRequired)process.exitCode=1;}
 catch(error){console.error(error.code==='ERR_MODULE_NOT_FOUND'?'Install the isolated tester dependencies first with npm ci.':'Live check could not start or save its report. Check the origin, browser installation and output directory.');process.exitCode=2;}
}
