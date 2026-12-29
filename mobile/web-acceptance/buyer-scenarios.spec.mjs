import {test,expect} from '@playwright/test';
import {buyerBriefSchema} from '../../backend/src/buyer-brief.mjs';
import {validateConversationResult} from '../../backend/src/buyer-conversation.mjs';
import {comparison} from '../../backend/src/engine.mjs';
const empty=()=>Object.fromEntries(Object.keys(buyerBriefSchema.properties).map(key=>[key,key==='summary'?'Phone offers in Bahrain':key==='category'?'goods':['evidence','questions'].includes(key)?[]:null]));
const first='List 30 phone sellers in Bahrain with range of price of 30BD. I want the best to choose.';
const correction='I am in Bahrain. Buy 1 phone, Retail, from local suppliers in Manama. Maximum BHD 30 per unit. Still list 30 suppliers.';
const complete={...empty(),transaction:'buy',quantity:1,mode:'Retail',scope:'local',buyerCountry:'BH',searchArea:'Manama',budget:30,currency:'BHD',budgetBasis:'per_unit',evidence:[['transaction','Buy'],['quantity','1 phone'],['mode','Retail'],['scope','local'],['buyerCountry','I am in Bahrain'],['searchArea','Manama'],['budget','30'],['currency','BHD'],['budgetBasis','per unit']].map(([field,quote])=>({field,quote}))};
const phone={id:'phone-a',title:'Example phone A',category:'goods',transaction:'buy',supplier:{id:'same-supplier',name:'Example shop',country:'BH',area:'Manama'},price:{amount:25,currency:'BHD',basis:'per_unit'},attributes:{},source:{url:'https://supplier.example/phone',retrievedAt:'2026-12-29T00:00:00Z'}};
test.beforeEach(async({page,baseURL})=>{await page.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort());await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));});

test('Bahrain phone question asks for clarification and reports actual unique supplier coverage',async({page})=>{
 const searches=[];let messages=0;
 await page.route('**/api/buyer-chat',r=>{
  messages++;const raw=messages===1?{...empty(),quantity:30,budget:30,currency:'BHD',evidence:[{field:'quantity',quote:'30 phone sellers'},{field:'budget',quote:'30BD'},{field:'currency',quote:'30BD'}]}:complete;
  return r.fulfill({json:validateConversationResult({reply:'Please clarify your requirements and review the brief before searching.',brief:raw,observations:[]},messages===1?first:first+'\n'+correction,0)});
 });
 await page.route('**/api/search',r=>{const request=r.request().postDataJSON();searches.push(request);return r.fulfill({json:{status:'completed',comparisons:comparison([phone,{...phone,id:'phone-b',title:'Example phone B',price:{...phone.price,amount:29}}],request),attempts:[],registry:{selected:1},requiresLoginNext:false}});});
 await page.goto('/buy');await page.getByLabel('Message Agentibe',{exact:true}).fill(first);await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.locator('.prompt-understood')).toContainText('30 requested');
 await expect(page.locator('#brief [name=quantity]')).toHaveValue('');await expect(page.locator('#brief [name=matchBudget]')).toHaveValue('');await expect(page.locator('#brief [name=buyerCountry]')).toHaveValue('');expect(searches).toHaveLength(0);
 await page.getByLabel('Message Agentibe',{exact:true}).fill(correction);await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.locator('.prompt-facts')).toContainText('Manama');await page.locator('.prompt-consent input').check();await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();
 await expect(page.locator('.buyer-requested-coverage')).toContainText('requested 30 suppliers');await expect(page.locator('.buyer-requested-coverage')).toContainText('1 distinct supplier');await expect(page.locator('.buyer-requested-coverage')).toContainText('has not been met');await expect(page.locator('.buyer-comparison-overview tbody tr')).toHaveCount(2);
 expect(searches).toHaveLength(1);expect(searches[0]).toMatchObject({quantity:1,requestedSupplierCount:30,buyerCountry:'BH',searchArea:'Manama',requirements:{budget:{amount:30,currency:'BHD',basis:'per_unit'}}});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('a late supplier response cannot overwrite a new buyer request',async({page})=>{
 let release;const gate=new Promise(resolve=>{release=resolve;});let entered=false;
 await page.route('**/api/buyer-chat',r=>r.fulfill({json:validateConversationResult({reply:'Review before searching.',brief:complete,observations:[]},correction,0)}));
 await page.route('**/api/search',async r=>{entered=true;await gate;return r.fulfill({json:{status:'completed',comparisons:comparison([phone],r.request().postDataJSON()),attempts:[],registry:{selected:1},requiresLoginNext:false}});});
 await page.goto('/buy');await page.getByLabel('Message Agentibe',{exact:true}).fill(correction);await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.locator('.prompt-understood')).toBeVisible();await page.locator('.prompt-consent input').check();await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();await expect.poll(()=>entered).toBe(true);
 const menu=page.getByRole('button',{name:'Your requests and search history',exact:true});if(await menu.isVisible())await menu.click();await page.getByRole('button',{name:/New request/}).click();await expect(page.getByLabel('Message Agentibe',{exact:true})).toHaveValue('');const response=page.waitForResponse('**/api/search');release();await response;await expect(page.locator('#results')).toBeEmpty();await expect(page.getByText('Example phone A',{exact:true})).toHaveCount(0);
});

test('long conversations use bounded editable supplier terms without losing the full request',async({page})=>{
 const searches=[],longRequest=correction+' '+('Please compare condition, delivery and warranty carefully. '.repeat(24));
 await page.route('**/api/buyer-chat',r=>r.fulfill({json:validateConversationResult({reply:'Review before searching.',brief:complete,observations:[]},correction,0)}));
 await page.route('**/api/search',r=>{searches.push(r.request().postDataJSON());return r.fulfill({json:{status:'no_connected_sources',comparisons:[],attempts:[],registry:{selected:0},requiresLoginNext:false}});});
 await page.goto('/buy');await page.getByLabel('Message Agentibe',{exact:true}).fill(longRequest);await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.locator('.prompt-understood')).toBeVisible();
 await page.locator('.prompt-review-details>summary').click();await page.getByLabel('Supplier search terms',{exact:true}).fill('refurbished Samsung phone');await page.locator('.prompt-consent input').check();await page.getByRole('button',{name:/Confirm brief & search suppliers/}).click();await expect(page.locator('#results')).toContainText('No connected supplier');
 expect(searches).toHaveLength(1);expect(searches[0].searchPhrase).toBe('refurbished Samsung phone');expect(searches[0].description.length).toBeGreaterThan(500);expect(searches[0].requirements.budget).toEqual({amount:30,currency:'BHD',basis:'per_unit'});expect(searches[0]).not.toHaveProperty('supplierSearchPhrase');
});
