import {test,expect} from '@playwright/test';
test('offer list opens the selected details and returns focus without losing other results',async({page},testInfo)=>{
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
 await page.goto('/buy');
 await page.getByLabel('Message Agentibe',{exact:true}).fill('Find a smartphone in Manama, Bahrain');await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.locator('.prompt-review-details')).toHaveAttribute('open','');
 for(const [field,value]of Object.entries({category:'goods',mode:'Retail',transaction:'buy'}))await page.locator('#brief [name='+field+']').selectOption(value);
 await page.locator('#local').click();await page.locator('.prompt-review-details>summary').click();
 await page.getByLabel('Supplier search terms',{exact:true}).fill('smartphone');await page.locator('#brief [name=buyerCountry]').selectOption('BH');await page.locator('#brief [name=searchArea]').fill('Manama');await page.locator('#brief [name=quantity]').fill('1');await page.locator('.prompt-consent input').check();
 const searchResponse=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/search');
 await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();
 const searchData=await(await searchResponse).json();
 await expect(page.locator('.buyer-offer-list-row')).toHaveCount(2);await expect(page.locator('.buyer-comparison-overview tbody tr')).toHaveCount(2);
 await expect(page.locator('.buyer-offer-list-row').first()).toContainText('Final charges unconfirmed');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 await page.screenshot({path:testInfo.outputPath('offer-list.png'),fullPage:true});
 const blue=page.getByRole('button',{name:'View details for SANDBOX smartphone blue',exact:true});await blue.click();
 const dialog=page.getByRole('dialog',{name:'Offer details',exact:true});await expect(dialog).toBeVisible();await expect(dialog.getByRole('heading',{name:'SANDBOX smartphone blue',exact:true})).toBeVisible();
 await expect(dialog.locator('.buyer-evidence-disclosure')).toHaveAttribute('open','');
 expect(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(false);
 await page.screenshot({path:testInfo.outputPath('offer-details.png')});
 await dialog.getByRole('button',{name:'Close details',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(blue).toBeFocused();await expect(page.locator('.buyer-offer-list-row')).toHaveCount(2);
 await page.getByRole('button',{name:'View details for SANDBOX smartphone black',exact:true}).click();await expect(dialog.getByRole('heading',{name:'SANDBOX smartphone black',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
 // Comparison rows open the same detailed popup rather than focusing hidden cards.
 await page.locator('.buyer-comparison-overview').getByRole('link',{name:'SANDBOX smartphone blue',exact:true}).click();await expect(dialog).toBeVisible();await expect(dialog.getByRole('heading',{name:'SANDBOX smartphone blue',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
 // A presentation-only 12-option fixture checks visibility without claiming
 // twelve distinct real suppliers or creating additional upstream records.
 await page.evaluate(data=>{
  const template=data.comparisons[0].offers[0];data.comparisons=[{...data.comparisons[0],offers:Array.from({length:12},(_,i)=>({...template,id:'layout-fixture-'+i,title:'Layout fixture option '+(i+1)}))}];data.selection=undefined;renderConnectedResults(data);
 },searchData);
 await expect(page.locator('.buyer-offer-list-row')).toHaveCount(12);await expect(page.locator('.buyer-comparison-overview tbody tr')).toHaveCount(12);
 await page.getByRole('button',{name:'View details for Layout fixture option 12',exact:true}).click();await expect(dialog.getByRole('heading',{name:'Layout fixture option 12',exact:true})).toBeVisible();
 expect(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(false);
});
