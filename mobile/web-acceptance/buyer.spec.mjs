import {test,expect} from '@playwright/test';
import {validateConversationResult} from '../../backend/src/buyer-conversation.mjs';

// Only the external response boundary is deterministic. The /buy HTML, styles,
// composer, message rendering, review form and search action are the real app.
const request='I want to buy 50 ergonomic office chairs wholesale from local suppliers in Manama, Bahrain. My total budget is BHD 2500.';
const brief={summary:'50 ergonomic office chairs from local suppliers in Manama, Bahrain.',category:'goods',transaction:'buy',mode:'Wholesale',quantity:50,scope:'local',buyerCountry:'BH',supplierCountry:null,searchArea:'Manama',budget:2500,currency:'BHD',budgetBasis:'one_time',technologies:null,quality:null,delivery:null,questions:[],evidence:[['transaction','buy'],['mode','wholesale'],['quantity','50'],['scope','local'],['buyerCountry','Bahrain'],['searchArea','Manama'],['budget','2500'],['currency','BHD'],['budgetBasis','total budget']].map(([field,quote])=>({field,quote}))};
const conversation=validateConversationResult({reply:'Review the organised brief and confirm it before searching suppliers.',brief,observations:[]},request,0);

test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
});

test('real Buyer Bot templates populate its message composer without auto-sending',async({page})=>{
 const sent=[];await page.route('**/api/buyer-chat',route=>{sent.push(route.request().postDataJSON());return route.fulfill({json:conversation});});
 await page.goto('/buy');await page.getByRole('button',{name:'Start a Furniture request',exact:true}).click();
 const composer=page.getByLabel('Message Agentibe',{exact:true});await expect(composer).toHaveValue(/I need furniture/);
 await page.locator('.buyer-optional-templates>summary').click();await page.getByRole('button',{name:'Bulk / wholesale',exact:true}).click();
 await expect(composer).toHaveValue(/wholesale quotation/);expect(sent).toEqual([]);
 await expect(page.getByRole('button',{name:'Upload product pictures',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('actual conversation renders a brief and searches only after buyer review and confirmation',async({page})=>{
 const messages=[],searches=[];
 await page.route('**/api/buyer-chat',route=>{messages.push(route.request().postDataJSON());return route.fulfill({json:conversation});});
 await page.route('**/api/search',route=>{searches.push(route.request().postDataJSON());return route.fulfill({json:{status:'no_connected_sources',comparisons:[],attempts:[],registry:{selected:0},requiresLoginNext:false}});});
 await page.goto('/buy');await page.getByLabel('Message Agentibe',{exact:true}).fill(request);
 expect(messages).toEqual([]);expect(searches).toEqual([]);
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.locator('.chat-message-user')).toContainText(request);
 await expect(page.locator('.chat-message-assistant')).toContainText(conversation.reply);
 await expect(page.locator('.prompt-understood')).toBeVisible();
 expect(messages).toHaveLength(1);expect(messages[0].messages.at(-1).content).toBe(request);expect(searches).toEqual([]);
 const confirm=page.locator('#brief').getByRole('button',{name:/Confirm brief & search suppliers/});
 await confirm.click();await expect(page.locator('#prompt-status')).toContainText('tick the confirmation');expect(searches).toEqual([]);
 await page.locator('.prompt-consent input').check();await confirm.click();
 await expect(page.locator('#results')).toContainText('No connected supplier is available');
 expect(searches).toHaveLength(1);expect(searches[0]).toMatchObject({quantity:50,category:'goods',buyerCountry:'BH',searchArea:'Manama'});
});

test('actual AI outage preserves the conversation and opens the manual review path',async({page})=>{
 let searches=0;await page.route('**/api/buyer-chat',route=>route.fulfill({status:503,json:{error:'AI assistance is unavailable.',aiUnavailable:true}}));
 await page.route('**/api/search',route=>{searches++;return route.abort();});
 await page.goto('/buy');await page.getByLabel('Message Agentibe',{exact:true}).fill(request);await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.locator('.chat-message-user')).toContainText(request);
 await expect(page.locator('#prompt-status')).toContainText('AI assistance is temporarily unavailable');
 await expect(page.locator('.prompt-review-details')).toHaveAttribute('open','');
 await expect(page.getByRole('button',{name:'Retry reply',exact:true})).toBeVisible();expect(searches).toBe(0);
});
