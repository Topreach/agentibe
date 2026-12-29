import {test,expect} from '@playwright/test';

test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
});

test('restored homepage artwork loads on desktop and phones',async({page})=>{
 await page.goto('/');await expect(page.locator('h1')).toHaveCount(1);
 const broken=await page.evaluate(async()=>{for(const image of document.images)image.loading='eager';await Promise.all([...document.images].map(image=>image.decode().catch(()=>{})));return [...document.images].filter(image=>!image.complete||!image.naturalWidth).map(image=>image.getAttribute('src'));});expect(broken).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('restored supplier journey and application form remain usable',async({page})=>{
 await page.goto('/');await page.locator('.process-role-details>summary').click();
 await page.getByRole('tab',{name:'For sellers',exact:true}).click();
 await expect(page.locator('#journey-seller-panel')).toBeVisible();
 await page.locator('#journey-seller-panel [data-interest-kind=founding_supplier]').click();
 await expect(page.getByRole('dialog',{name:'Apply as a founding supplier',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close',exact:true}).click();
});

test('restored homepage language dialog opens and closes',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Language and location',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Language & location',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close language and location',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Language & location',exact:true})).toBeHidden();
});
