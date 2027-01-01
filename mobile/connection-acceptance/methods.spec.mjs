import {test,expect} from '@playwright/test';
import {methods,richMethods} from '../../sandbox/ecommerce/methods.mjs';
for(const [index,method]of methods.entries())test(method+' preserves seller facts and displays photos in the buyer dashboard',async({page},testInfo)=>{
 const base='http://127.0.0.1:'+(43100+index);
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
 await page.goto(base+'/buy');
 await page.getByLabel('Message Agentibe',{exact:true}).fill('Find a smartphone in Manama, Bahrain');
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.locator('.prompt-review-details')).toHaveAttribute('open','');
 for(const [name,value]of Object.entries({category:'goods',mode:'Retail',transaction:'buy'}))await page.locator('#brief [name='+name+']').selectOption(value);
 await page.locator('#local').click();await page.locator('.prompt-review-details>summary').click();
 await page.getByLabel('Supplier search terms',{exact:true}).fill('smartphone');
 await page.locator('#brief [name=buyerCountry]').selectOption('BH');
 await page.locator('#brief [name=searchArea]').fill('Manama');await page.locator('#brief [name=quantity]').fill('1');await page.locator('.prompt-consent input').check();
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/search');
 await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();
 const response=await responsePromise;expect(response.status()).toBe(200);const data=await response.json();
 expect(data.registry.selected).toBe(1);const offers=data.comparisons.flatMap(g=>g.offers);expect(offers).toHaveLength(2);
 expect(offers.map(o=>o.price.amount).sort((a,b)=>a-b)).toEqual([25,29]);
 for(const offer of offers){
  expect(offer.description).toContain('8 GB RAM');expect(offer.description).not.toMatch(/<p>/);
  expect(offer.price).toMatchObject({currency:'BHD',basis:'per_unit'});
  expect(offer.supplier).toMatchObject({name:'SANDBOX ecommerce seller',country:'BH',area:'Manama'});
  expect(offer.media.filter(m=>m.type==='image')).toHaveLength(2);expect(offer.pilotReadOnly).toBe(true);expect(offer.attributionAvailable).toBe(false);
  expect(new URL(offer.source.url).hostname).toBe('ecommerce.sandbox.example.com');expect(Number.isFinite(Date.parse(offer.source.retrievedAt))).toBe(true);
  expect(offer.costComparison).toBeTruthy();
  if(richMethods.has(method)){
   expect(offer.media.filter(m=>m.type==='video')).toHaveLength(1);
   expect(offer.specifications.quality).toMatchObject({status:'supplier_claim'});
   expect(offer.specifications.warranty.value).toContain('12-month');
   expect(offer.specifications.storage.value).toBe('128 GB');
  }else expect(offer.specifications.quality).toBeUndefined();
 }
 const offer=offers.find(o=>o.title.includes('blue'));await expect(page.locator('#results')).toContainText(offer.title);
 if(richMethods.has(method)){
  await expect(page.locator('.buyer-supplier-video')).toHaveCount(2);
  await expect(page.locator('.buyer-supplier-video video')).toHaveCount(0);
 }
 if(method==='universal-api'){
  await page.getByRole('button',{name:'View details for '+offer.title,exact:true}).click();
  const detail=page.getByRole('dialog',{name:'Offer details',exact:true});await expect(detail).toBeVisible();
  await detail.getByRole('button',{name:'Load supplier video',exact:true}).click();await expect(detail.locator('video')).toHaveCount(1);
  await detail.getByRole('button',{name:'Close details',exact:true}).click();await expect(page.locator('.buyer-supplier-video video')).toHaveCount(0);
 }
 const details=await page.request.post(base+'/api/offer-details',{data:{offerToken:offer.offerToken}});expect(details.status()).toBe(200);
 const facts=await details.json();expect(facts.checkout.available).toBe(false);expect(facts.reviews.count).toBe(0);expect(facts.reviews.averageRating).toBeNull();
 expect(facts.evidence.every(f=>f.kind==='supplier_statement'&&f.sourceUrl)).toBe(true);
 expect(facts.notice).toContain('Missing charges are not zero');
 if(richMethods.has(method))expect(facts.evidence.some(f=>f.value.includes('Supplier-declared grade A'))).toBe(true);
 await page.getByRole('button',{name:'View 2 photos of '+offer.title,exact:true}).click();
 const gallery=page.locator('.buyer-gallery-dialog');await expect(gallery).toBeVisible();
 await expect.poll(()=>gallery.locator('.buyer-gallery-image').evaluate(img=>img.complete&&img.naturalWidth>16)).toBe(true);
 await gallery.getByRole('button',{name:'Next photo',exact:true}).click();await expect(gallery.getByRole('status')).toHaveText('Photo 2 of 2');
 await expect.poll(()=>gallery.locator('.buyer-gallery-image').evaluate(img=>img.complete&&img.naturalWidth>16)).toBe(true);
 await page.screenshot({path:testInfo.outputPath(method+'-gallery.png')});
 await gallery.getByRole('button',{name:'Close photos',exact:true}).click();expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 await testInfo.attach('field-coverage',{body:JSON.stringify({method,environment:'local_protocol_simulation',offers:2,checks:['description','price','currency','basis','supplier','location','source','freshness','images','gallery','unknown_charges','no_fabricated_reviews','supplier_claim_labels'],structuredQuality:richMethods.has(method)?'supplier_claim':'not_mapped_not_invented',hostedPlatform:'not_tested',liveAI:'not_tested'},null,2),contentType:'application/json'});
});
