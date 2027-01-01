import {test,expect} from '@playwright/test';
test('connected sandbox shop returns product photos into the real buyer dashboard',async({page,context},testInfo)=>{
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
 await page.goto('/buy');
 // Deliberate model outage opens the real manual fallback. Search and image
 // endpoints are real; this test does not claim real-model understanding.
 await page.getByLabel('Message Agentibe',{exact:true}).fill('Find a smartphone in Manama, Bahrain');
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.locator('.prompt-review-details')).toHaveAttribute('open','');
 await page.locator('#brief [name=category]').selectOption('goods');
 await page.locator('#brief [name=mode]').selectOption('Retail');
 await page.locator('#brief [name=transaction]').selectOption('buy');
 await page.locator('#local').click();
 await page.locator('.prompt-review-details>summary').click();
 await page.getByLabel('Supplier search terms',{exact:true}).fill('smartphone');
 await page.locator('#brief [name=buyerCountry]').selectOption('BH');
 await page.locator('#brief [name=searchArea]').fill('Manama');
 await page.locator('#brief [name=quantity]').fill('1');
 await page.locator('.prompt-consent input').check();
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/search');
 await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();
 const response=await responsePromise;expect(response.status()).toBe(200);
 expect(response.request().postDataJSON()).toMatchObject({searchPhrase:'smartphone',buyerCountry:'BH',searchArea:'Manama'});
 const result=await response.json();expect(result.registry.selected).toBe(1);
 const offers=result.comparisons.flatMap(group=>group.offers);expect(offers).toHaveLength(2);
 expect(offers.every(o=>o.media.length===2&&o.pilotReadOnly&&!o.attributionAvailable)).toBe(true);
 await expect(page.locator('#results')).toContainText('SANDBOX smartphone blue');
 const photoButton=page.getByRole('button',{name:'View 2 photos of SANDBOX smartphone blue',exact:true});
 await photoButton.click();
 const gallery=page.locator('.buyer-gallery-dialog');await expect(gallery).toBeVisible();
 const image=gallery.locator('.buyer-gallery-image');
 await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth>16)).toBe(true);
 const first=await image.getAttribute('src');
 await gallery.getByRole('button',{name:'Next photo',exact:true}).click();
 await expect(gallery.getByRole('status')).toHaveText('Photo 2 of 2');
 await expect.poll(()=>image.evaluate(img=>img.complete&&img.naturalWidth>16)).toBe(true);
 expect(await image.getAttribute('src')).not.toBe(first);
 await page.screenshot({path:testInfo.outputPath('buyer-supplier-gallery.png'),fullPage:true});
 // A different browser session cannot reuse this buyer's image token.
 const outsider=await context.browser().newContext();
 const denied=await outsider.request.get(new URL(first,'http://127.0.0.1:4198').href);
 expect(denied.status()).toBe(404);await outsider.close();
 await gallery.getByRole('button',{name:'Close photos',exact:true}).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
