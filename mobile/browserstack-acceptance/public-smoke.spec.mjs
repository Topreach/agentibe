import {test,expect} from './fixture.mjs';
import {readFile} from 'node:fs/promises';
import {allowedRequest} from '../../tools/live-check/policy.mjs';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
test('anonymous live entry pages render and meet automated accessibility checks',async({page,context,baseURL})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.name));
 await context.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
 await context.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===baseURL&&url.pathname==='/__agentibe_bstack_axe.js'&&request.method()==='GET')return route.fulfill({contentType:'text/javascript',body:axe});
  return allowedRequest(request.url(),request.method(),baseURL)?route.continue():route.abort();
 });
 for(const path of ['/','/buy','/supply','/supplier/login','/supplier/register','/buyer/login']){
  const response=await page.goto(path,{waitUntil:'domcontentloaded'});expect(response.status(),path).toBe(200);
  await expect(page.locator('main h1:visible, main h2:visible').first()).toBeVisible();
  await page.addScriptTag({url:baseURL+'/__agentibe_bstack_axe.js'});
  const result=await page.evaluate(async()=>{
   let timer;try{const audit=await Promise.race([axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Accessibility check timed out')),20000);})]);return {overflow:document.documentElement.scrollWidth>innerWidth+1,violations:audit.violations.map(v=>({id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)}))};}finally{clearTimeout(timer);}
  });
  expect(result.overflow,path).toBe(false);expect(result.violations,path).toEqual([]);
 }
 expect(errors).toEqual([]);
});
