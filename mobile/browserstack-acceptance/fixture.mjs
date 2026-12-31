import {test as base,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {parse} from 'yaml';
import {capabilities} from '../scripts/browserstack-policy.mjs';
const require=createRequire(import.meta.url),version=require('playwright/package.json').version;
export const test=base.extend({
 browser:[async({playwright},use,info)=>{
  if(process.env.AGENTIBE_BROWSERSTACK_LOCAL_VALIDATION==='1'){
   const browser=await playwright.chromium.launch();try{await use(browser);}finally{await browser.close();}return;
  }
  const config=parse(await readFile(new URL('../browserstack.yml',import.meta.url),'utf8'));
  const caps=capabilities(config,process.env,{version,name:info.project.name});
  let browser;
  try{browser=await playwright.chromium.connect({wsEndpoint:'wss://cdp.browserstack.com/playwright?caps='+encodeURIComponent(JSON.stringify(caps)),timeout:60000});}
  catch{throw Error('BrowserStack session could not start. Check account credentials, Automate entitlement and supported Playwright version. No credential-bearing diagnostic URL is included.');}
  try{await use(browser);}finally{await browser.close();}
 },{scope:'worker'}]
});
test.afterEach(async({page},info)=>{
 if(process.env.AGENTIBE_BROWSERSTACK_LOCAL_VALIDATION==='1')return;
 const status=info.status===info.expectedStatus?'passed':'failed';
 await page.evaluate(()=>{},'browserstack_executor: '+JSON.stringify({action:'setSessionStatus',arguments:{status,reason:status==='passed'?'Anonymous public smoke assertions passed':'Public smoke assertion failed; inspect the redacted local report'}}));
});
export {expect};
