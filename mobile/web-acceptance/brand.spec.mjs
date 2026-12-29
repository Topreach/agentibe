import {test,expect} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import {brandedEmail} from '../../backend/src/email-branding.mjs';

test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
});

test('one Agentibe AI logo loads across public and account surfaces without overflow',async({page},info)=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 for(const path of ['/','/buy','/supply','/apps','/privacy','/admin/login']){
  await page.goto(path);const logo=page.locator('img.agentibe-wordmark:visible').first();await expect(logo).toBeVisible();await expect(logo).toHaveAttribute('src','/agentibe-logo.png');
  await expect.poll(()=>logo.evaluate(image=>image.complete&&image.naturalWidth>0)).toBe(true);
  const box=await logo.boundingBox();expect(box.width).toBeGreaterThan(90);expect(box.height).toBeGreaterThan(15);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),path).toBe(false);
  if(path==='/buy'&&await page.locator('.rail-brand .agentibe-wordmark').count())await expect(page.locator('.rail-brand .agentibe-wordmark')).toHaveCSS('filter','none');
  if(path==='/'||path==='/buy')await page.screenshot({path:fileURLToPath(new URL('../../work/brand-'+(path==='/'?'home':'buyer')+'-'+info.project.name+'.png',import.meta.url)),fullPage:path==='/'});
 }
 expect(errors).toEqual([]);
});

test('branded transactional email has readable content and its inline logo at phone widths',async({page},info)=>{
 const mail=await brandedEmail({subject:'Verify your company email',text:'Welcome to Agentibe.\n\nConfirm your company email:\nhttps://agentibe.com/supplier/verify-email#token=synthetic-preview\n\nThis link expires in 30 minutes.'});
 await page.route('**/brand-email-preview',route=>route.fulfill({contentType:'text/html',body:mail.html.replace('cid:agentibe-logo@agentibe.com','/agentibe-logo.png')}));
 await page.goto('/brand-email-preview');await expect(page.getByRole('img',{name:'Agentibe AI',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Verify your company email',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:/https:\/\/agentibe.com\/supplier\/verify-email/})).toHaveAttribute('href',/token=synthetic-preview/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 await page.screenshot({path:fileURLToPath(new URL('../../work/brand-email-'+info.project.name+'.png',import.meta.url)),fullPage:true});
});
