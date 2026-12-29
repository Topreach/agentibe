import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
const paths=['/buy','/supply','/buyer/login','/buyer/forgot-password','/buyer/reset-password','/buyer/delete-account','/supplier/delete-account','/supplier/login','/supplier/two-factor','/supplier/register','/supplier/forgot-password','/apps','/contact','/privacy','/terms','/supplier-commission-terms','/account-deletion','/supplier/api-guide'];

for(const path of paths)test('public surface is readable and usable: '+path,async({page,baseURL})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.route('**/review-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));
 const response=await page.goto(path);
 expect(response.status()).toBe(200);
 await expect(page.locator('h1')).toHaveCount(1);
 await page.addScriptTag({url:'/review-axe.js'});
 const findings=await page.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth,violations:(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}))}));
 expect(findings.overflow).toBe(false);
 expect(findings.violations).toEqual([]);
 expect(errors).toEqual([]);
});
