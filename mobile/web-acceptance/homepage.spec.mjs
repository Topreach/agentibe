import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');

test.beforeEach(async({page,baseURL})=>{
  await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
});
async function accessible(page){
  await page.route('**/review-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({url:'/review-axe.js'});
  const issues=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}));});
  expect(issues).toEqual([]);
}
test('restored homepage keeps its original hero, connected diagram and keyboard role controls',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/');
 await expect(page.locator('h1')).toContainText('market hub');
 await expect(page.locator('.commerce-diagram')).toBeVisible();
 await expect(page.locator('.buyer-product-preview')).toHaveCount(0);
 await page.locator('.process-role-details>summary').click();
 const buyers=page.getByRole('tab',{name:'For buyers',exact:true});await buyers.focus();await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'For sellers',exact:true})).toBeFocused();
 await expect(page.locator('#journey-seller-panel')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 expect(errors).toEqual([]);
});

test('restored sample passes an editable brief to Buyer Bot without sending requests',async({page})=>{
 const submitted=[];page.on('request',r=>{if(['/api/search','/api/buyer-chat'].includes(new URL(r.url()).pathname))submitted.push(r.url());});
 await page.goto('/');await page.locator('.process-role-details>summary').click();
 await page.locator('#try-request').fill('Find 12 office chairs with adjustable backs');
 await page.locator('#try-update').click();await page.locator('[data-demo-continue]').click();
 await expect(page).toHaveURL(/\/buy$/);
 await expect(page.getByLabel('Message Agentibe',{exact:true})).toHaveValue(/Find 12 office chairs with adjustable backs/);
 expect(submitted).toEqual([]);
});

test('install invitation respects engagement and dismissal, with a permanent manual entry',async({page})=>{
  await page.goto('/');await expect(page.locator('.agentibe-install-invitation')).toHaveCount(0);
  await page.evaluate(()=>scrollTo(0,document.querySelector('.hero').offsetTop+document.querySelector('.hero').offsetHeight+100));
  const card=page.getByRole('complementary',{name:'Install Agentibe'});await expect(card).toBeVisible();
  await accessible(page);await card.getByRole('button',{name:'Not now',exact:true}).click();await expect(card).toHaveCount(0);
  const until=await page.evaluate(()=>Number(localStorage.getItem('agentibe.install-invitation.dismissed-until')));expect(until).toBeGreaterThan(Date.now()+6*86400000);
  await page.reload();await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await expect(card).toHaveCount(0);
  await page.goto('/apps');await page.getByRole('button',{name:'Install Agentibe',exact:true}).click();await expect(card).toBeVisible();
  await card.getByRole('button',{name:'Not now',exact:true}).click();
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')));
  await expect(page.getByRole('button',{name:'Already installed',exact:true})).toBeDisabled();
});
test('platform selector and public destinations remain usable',async({page})=>{
  await page.goto('/');
  for(const name of ['Extension','Android','iPhone','Web browser']){
    await page.getByRole('tab',{name,exact:true}).click();
    await expect(page.locator('.platform-grid>article:visible')).toHaveCount(1);
  }
  for(const path of ['/apps','/privacy','/terms','/account-deletion','/contact']){
    const response=await page.goto(path);expect(response.status()).toBe(200);await expect(page.locator('h1')).toHaveCount(1);
  }
});
