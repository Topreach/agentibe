import {test,expect} from '@playwright/test';
test('Paystack admin panel saves privately, verifies stored configuration and displays webhook instructions',async({page},testInfo)=>{
 let state={mode:'test',revision:0,secretStored:false,webhookSecretStored:false,verification:{status:'not_checked'},webhook:{status:'not_received'},webhookUrl:'https://agentibe.example/api/billing/paystack/webhook',collectionEnabled:false};
 const writes=[];await page.route('**/api/admin/configuration',async route=>{
  if(route.request().method()==='POST'){
   const input=route.request().postDataJSON();writes.push(input);expect(input.expectedRevision).toBe(state.revision);state={...state,revision:state.revision+1};
   if(input.action==='save_paystack')state={...state,mode:input.mode,secretStored:!input.clearCredentials,webhookSecretStored:!input.clearCredentials,verification:{status:'not_checked'}};
   else state.verification={status:'verified',summary:'API key accepted. No payment was created.'};
  }
  await route.fulfill({json:{result:{saved:true},configuration:{paystack:state},paystack:state}});
 });
 await page.goto('/buy');await page.addScriptTag({url:'/admin-settings-sections.js'});await page.addStyleTag({url:'/operations.css'});
 await page.evaluate(async()=>{
  window.api=async(url,input)=>{const response=await fetch(url,{method:input?'POST':'GET',headers:input?{'content-type':'application/json'}:{},...(input?{body:JSON.stringify(input)}:{})});return response.json();};
  const main=document.getElementById('main');main.replaceChildren();const panel=document.createElement('section');panel.className='settings-panel';panel.innerHTML='<div data-billing-settings></div>';main.append(panel);await mountAdminPaystackSettings(panel);
 });
 await expect(page.getByRole('heading',{name:'Paystack connection',exact:true})).toBeVisible();await expect(page.locator('.paystack-settings code')).toHaveText(state.webhookUrl);
 const key='sk_'+'test_'+'a'.repeat(32),secret='whsec_'+'b'.repeat(32);
 await page.getByLabel('Secret API key',{exact:true}).fill(key);await page.getByLabel('Webhook signing secret (recommended)',{exact:true}).fill(secret);
 await expect(page.getByLabel('Secret API key',{exact:true})).toHaveAttribute('type','password');await page.getByRole('button',{name:'Save Paystack settings',exact:true}).click();
 await expect(page.getByLabel('Secret API key',{exact:true})).toHaveValue('');await expect(page.getByLabel('Webhook signing secret (recommended)',{exact:true})).toHaveValue('');expect(writes[0].secretKey).toBe(key);
 await page.getByRole('button',{name:'Verify API connection',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'API key accepted'})).toBeVisible();
 expect(writes[1]).toEqual({action:'verify_paystack',expectedRevision:1});await expect(page.locator('.paystack-settings')).toContainText('Not enabled by this setup');
 await page.screenshot({path:testInfo.outputPath('paystack-admin-settings.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
