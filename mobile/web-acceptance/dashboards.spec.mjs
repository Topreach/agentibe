import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {AdminConfiguration} from '../../backend/src/admin-configuration.mjs';
import {roleAssets} from '../../backend/src/role-assets.mjs';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
const adminHtml=await readFile(new URL('../../public/operations.html',import.meta.url),'utf8');
const supplierHtml=roleAssets(await readFile(new URL('../../public/app.html',import.meta.url),'utf8'),'supplier').replace('<body>','<body data-role="supplier">');
const vault=new AdminConfiguration({file:':memory:'});
const configuration={...vault.snapshot({id:'synthetic-owner',role:'admin'}),storage:'postgres',availableSections:['privacy','general','google','smtp','templates','billing','security','readiness','social','supplier_policy'],mail:{runtimeDeliveryEnabled:false,outboundEnabled:false,inboundEnabled:false},emailDispatchEnabled:false,emailReceivingEnabled:false};vault.close();
const supplier=JSON.parse(await readFile(new URL('../accessibility/fixtures/supplier.json',import.meta.url),'utf8'));
const admin={storage:'postgres',sharedDirectories:true,supportInbox:true,suppliers:[],buyers:[],support:[],supplierQueries:[],pilotReviews:[],reviews:[],audit:[],finance:{totals:[],orders:[],payments:[],invoices:[]},pages:{},counts:{suppliers:'0',buyers:'0',openSupport:'0',complaints:'0'}};
async function inspect(page,findings=null,label=''){
 await page.route('**/review-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));
 if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({url:'/review-axe.js'});
 const issues=await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))})));
 if(findings){if(issues.length)findings.push({label,issues});}else expect(issues).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
}
async function adminFixture(page){
 const unknown=[],writes=[];
 // The real server correctly protects /admin. Supply its unchanged HTML only
 // in this synthetic interface fixture; authentication stays covered server-side.
 await page.route('**/admin',route=>route.fulfill({contentType:'text/html',body:adminHtml}));
 await page.route('**/api/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname;
  if(request.method()!=='GET'){writes.push(path);await route.fulfill({status:405,json:{error:'No mutations in review fixture'}});return;}
  let body;
  if(path==='/api/admin/session')body={user:{id:'synthetic-owner',email:'admin@example.com',operatorRole:'owner',readOnly:false}};
  else if(path==='/api/admin/dashboard')body=admin;
  else if(path==='/api/admin/configuration')body=configuration;
  else if(['/api/admin/directory','/api/admin/inbox','/api/admin/interests'].includes(path))body={items:[],page:{hasMore:false,nextCursor:null}};
  else if(path==='/api/admin/email')body={scope:'Synthetic mail records only',settings:{outboundEnabled:false,inboundEnabled:false},messages:[],suppressed:[],page:{hasMore:false}};
  else if(path==='/api/admin/collection')body={providers:[],enabled:false,statements:[]};
  else if(path==='/api/admin/merchant-attribution')body={integrations:[],events:[],connections:[],page:{hasMore:false}};
  else if(path==='/api/admin/security')body={mfaEnabled:true,mfaRequired:true,operatorRole:'owner',sessions:[],operators:[],recoveryCodesRemaining:8};
  else if(path==='/api/admin/readiness')body={checks:[{label:'Business worker',status:'validation_required',detail:'Synthetic review; no real worker inspected.'}]};
  else if(path==='/api/admin/monitoring')body={worker:{alive:false},jobs:{queued:0,dead:0},alerts:[{id:'worker_missing',severity:'warning',detail:'Synthetic missing heartbeat'}]};
  else {unknown.push(path);body={error:'Missing review fixture'};}
  await route.fulfill({json:body});
 });return {unknown,writes};
}
test.beforeEach(async({page,baseURL})=>{await page.emulateMedia({reducedMotion:'reduce'});await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());});

test('admin primary pages render without errors and remain accessible',async({page})=>{
 test.setTimeout(90000);const errors=[],findings=[];page.on('pageerror',e=>errors.push(e.message));const fixture=await adminFixture(page);await page.goto('/admin');await expect(page.locator('#page-title')).toHaveText('Operations overview');
 for(const tab of ['overview','suppliers','buyers','connections','leads','support','complaints','queries','reviews','finance','rates','attribution','email','audit','readiness','security']){
  await page.locator('[data-tab="'+tab+'"]').first().evaluate(button=>button.click());
  await expect(page.locator('#page-content')).not.toContainText(/Retrieving|Loading your security/);
  await expect(page.locator('#page-content')).not.toContainText(/could not|temporarily unavailable|Missing review fixture/i);
  await inspect(page,findings,tab);
  if(tab==='readiness'){await expect(page.locator('.health-state').filter({hasText:'Missing'})).toHaveClass(/health-attention/);await expect(page.locator('.health-state').filter({hasText:'warning'})).toHaveClass(/health-attention/);}
 }
 expect(findings).toEqual([]);expect(errors).toEqual([]);expect(fixture.unknown).toEqual([]);expect(fixture.writes).toEqual([]);
});

test('admin settings expose email setup and never claim a disabled sender is connected',async({page})=>{
 test.setTimeout(90000);const findings=[],fixture=await adminFixture(page);await page.goto('/admin');await page.locator('[data-tab=configuration][data-config-shortcut=general]').evaluate(button=>button.click());await expect(page.locator('#settings-panel')).toBeVisible();
 for(const section of configuration.availableSections){
  await page.locator('[data-config-tab="'+section+'"]').evaluate(button=>button.click());
  await expect(page.locator('#settings-panel')).not.toContainText(/Retrieving|Loading your security/);await inspect(page,findings,section);
  if(section==='smtp'){await expect(page.getByRole('button',{name:'Send test email',exact:true})).toBeDisabled();await expect(page.locator('#settings-panel')).toContainText('AGENTIBE_ACCOUNT_MAIL_ENABLED=1');await expect(page.getByRole('button',{name:'Enable outgoing email',exact:true})).toHaveCount(0);}
 }
 expect(findings).toEqual([]);expect(fixture.unknown).toEqual([]);expect(fixture.writes).toEqual([]);
});

test('supplier overview offers verification and every dashboard section remains usable',async({page})=>{
 test.setTimeout(90000);const findings=[],errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/supplier/dashboard',route=>route.fulfill({contentType:'text/html',body:supplierHtml}));
 let sends=0;await page.route('**/api/**',async route=>{const path=new URL(route.request().url()).pathname;let body={};
  if(path==='/api/supplier-session')body={user:{id:'synthetic-supplier',email:'owner@supplier.example',role:'supplier'}};
  else if(path==='/api/supplier-dashboard')body={...supplier.snapshot,storage:'postgres'};
  else if(path==='/api/supplier-draft')body={draft:supplier.draft};
  else if(path==='/api/supplier-security')body={enabled:false,method:null,emailAvailable:false,emailVerified:false,recoveryCodesRemaining:0};
  else if(path==='/api/supplier-email-verification'){if(route.request().method()==='POST'){sends++;body={queued:true,message:'A verification link has been queued for your company inbox.'};}else body={email:'owner@supplier.example',verified:false};}
  await route.fulfill({json:body});
 });await page.goto('/supplier/dashboard');await expect(page.getByRole('heading',{name:'Company email verification'})).toBeVisible();expect(sends).toBe(0);
 await page.getByRole('button',{name:'Send verification email',exact:true}).click();expect(sends).toBe(1);await expect(page.getByRole('button',{name:'Resend verification email',exact:true})).toBeEnabled();await expect(page.getByRole('status').filter({hasText:'queued for your company inbox'})).toBeVisible();await inspect(page,findings,'overview');
 for(const tab of ['enquiries','orders','reviews','sales','growth','connections','settings','support']){
  await page.locator('.dash-tabs [data-tab="'+tab+'"]').evaluate(button=>button.click());await expect(page.locator('.dash-content')).not.toContainText('Loading your workspace');await expect(page.locator('.sdx-request-error')).toHaveCount(0);await inspect(page,findings,tab);
 }
 expect(findings).toEqual([]);expect(errors).toEqual([]);
});

test('supplier verification link needs explicit confirmation and is removed from the address bar',async({page})=>{
 const token='a'.repeat(64),requests=[];
 await page.route('**/api/supplier-email-verification',async route=>{requests.push(route.request().postDataJSON());await route.fulfill({json:{verified:true,message:'Your company email is verified.'}});});
 await page.goto('/supplier/verify-email#token='+token);await expect(page.getByRole('button',{name:'Verify company email',exact:true})).toBeVisible();expect(requests).toHaveLength(0);expect(new URL(page.url()).hash).toBe('');
 await page.getByRole('button',{name:'Verify company email',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Your company email is verified.'})).toBeVisible();expect(requests).toEqual([{action:'verify',confirm:true,token}]);await expect(page.getByRole('button',{name:'Verify company email',exact:true})).toBeDisabled();await inspect(page);
});

test('SMTP test explains its lock, refreshes server permission and preserves unsaved edits',async({page})=>{
 await adminFixture(page);
 let current={...structuredClone(configuration),smtp:{...structuredClone(configuration.smtp),fromEmail:'support@example.com',fromName:'Agentibe',host:'mail.example.com',port:465,username:'support@example.com',passwordStored:true,configured:true,verification:{status:'verified'}},mail:{runtimeDeliveryEnabled:true,requestedOutboundEnabled:false,outboundEnabled:false},emailDispatchEnabled:false};
 const actions=[];
 await page.route('**/api/admin/configuration',async route=>{
  if(route.request().method()==='POST'){
   const input=route.request().postDataJSON();actions.push(input.action);
   expect(['save_smtp_connect','save_mail']).toContain(input.action);if(input.action==='save_mail'){expect(input.outboundEnabled).toBe(true);expect(input.inboundEnabled).toBe(false);expect(input.expectedRevision).toBe(0);}
   current={...current,emailDispatchEnabled:true,mail:{...current.mail,requestedOutboundEnabled:true,outboundEnabled:true}};
   await route.fulfill({json:{result:{status:'verified',saved:true},configuration:current}});return;
  }
  await route.fulfill({json:current});
 });
 await page.goto('/admin');await page.locator('[data-tab=configuration][data-config-shortcut=general]').evaluate(button=>button.click());
 await expect(page.locator('#settings-panel')).toBeVisible();
 if(await page.locator('[data-settings-mobile]').isVisible())await page.locator('[data-settings-mobile]').selectOption('smtp');else await page.locator('[data-config-tab=smtp]').click();
 const send=page.getByRole('button',{name:'Send test email',exact:true});
 await expect(send).toBeDisabled();await expect(page.locator('#smtp-test-guidance')).toContainText('Outgoing email permission is not saved');
 await page.getByLabel('Test recipient email').fill('recipient@example.com');
 await page.getByRole('button',{name:'Enable outgoing email',exact:true}).click();await expect(send).toBeEnabled();await expect(page.locator('#smtp-test-result')).toContainText('Outgoing email enabled');await expect(page.getByRole('button',{name:'Enable outgoing email',exact:true})).toHaveCount(0);
 current={...current,emailDispatchEnabled:true,mail:{...current.mail,requestedOutboundEnabled:true,outboundEnabled:true}};
 await page.getByRole('button',{name:'Refresh sending status',exact:true}).click();
 await expect(page.getByRole('button',{name:'Refresh sending status',exact:true})).toBeEnabled();
 await expect(send).toBeEnabled();await expect(page.getByLabel('Test recipient email')).toHaveValue('recipient@example.com');
 const host=page.getByLabel('SMTP server hostname',{exact:true});await host.fill('changed.example.com');
 await expect(send).toBeDisabled();await expect(page.locator('#smtp-test-guidance')).toContainText('unsaved changes');
 await page.getByRole('button',{name:'Refresh sending status',exact:true}).click();
 await expect(host).toHaveValue('changed.example.com');await expect(page.locator('#smtp-test-result')).toContainText('unsaved changes');
 await page.getByRole('button',{name:'Save & verify connection',exact:true}).click();
 await expect(send).toBeEnabled();expect(actions).toEqual(['save_mail','save_smtp_connect']);
});
