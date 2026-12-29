import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {roleAssets} from '../../backend/src/role-assets.mjs';
const supplierHtml=roleAssets(await readFile(new URL('../../public/app.html',import.meta.url),'utf8'),'supplier').replace('<body>','<body data-role="supplier">');
const fixture=JSON.parse(await readFile(new URL('../accessibility/fixtures/supplier.json',import.meta.url),'utf8'));
const qr='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aMZ0AAAAASUVORK5CYII=';
const codes=Array.from({length:10},(_,i)=>('ABCDEF0'+i).repeat(4).match(/.{8}/g).join('-'));
const user={id:'synthetic-supplier',email:'owner@supplier.example',role:'supplier'};
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
async function accessible(page){await page.route('**/supplier-security-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({url:'/supplier-security-axe.js'});const violations=await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(issue=>({id:issue.id,targets:issue.nodes.map(node=>({target:node.target,detail:node.failureSummary}))})));expect(violations).toEqual([]);}
async function supplier(page,{signed=true,method=null,emailAvailable=false}={}){
 await page.route('**/supplier/dashboard**',route=>route.fulfill({contentType:'text/html',body:supplierHtml}));
 const writes=[];let active=signed,state={enabled:!!method,method,recoveryCodesRemaining:method?10:0,emailAvailable,emailVerified:emailAvailable};
 await page.route('**/api/**',async route=>{
  const path=new URL(route.request().url()).pathname,input=route.request().method()==='POST'?route.request().postDataJSON():null;let body={};
  if(path==='/api/supplier-session')body={user:active?user:null};
  else if(path==='/api/supplier-dashboard')body={...fixture.snapshot,storage:'postgres'};
  else if(path==='/api/supplier-draft')body={draft:fixture.draft};
  else if(path==='/api/supplier-email-verification')body={email:user.email,verified:emailAvailable};
  else if(path==='/api/supplier-security'){
   if(!input)body=state;else{
    writes.push({path,input});if(input.password==='incorrect-password'){await route.fulfill({status:401,json:{error:'Email or password is incorrect.'}});return;}
    if(input.action==='begin')body={enrollmentToken:'a'.repeat(64),method:input.method,...(input.method==='totp'?{qr,secret:'SYNTHETIC-SETUP-KEY'}:{})};
    else if(input.action==='enable'){state={...state,enabled:true,method:emailAvailable?'email':'totp',recoveryCodesRemaining:10};body={enabled:true,method:state.method,recoveryCodes:codes};}
    else if(input.action==='rotate_recovery')body={enabled:true,recoveryCodes:codes};
    else if(input.action==='disable'){state={...state,enabled:false,method:null,recoveryCodesRemaining:0};body={enabled:false};}
    else if(input.action==='begin_manage')body={queued:true,managementToken:'c'.repeat(64)};
   }
  }else if(path==='/api/supplier-login'){writes.push({path,input});body={requiresTwoFactor:true,method:method||'totp',emailQueued:emailAvailable};}
  else if(path==='/api/supplier-two-factor'){
   if(!input)body={method:method||'totp',emailQueued:emailAvailable,expiresIn:300};
   else{writes.push({path,input});if(input.action==='resend')body={queued:true,message:'A fresh code has been queued.'};else if(input.code==='000000'){await route.fulfill({status:401,json:{error:'Code is invalid or already used.'}});return;}else{active=true;body={user};}}
  }
  await route.fulfill({json:body});
 });return {writes};
}
test.beforeEach(async({page,baseURL})=>{await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());await page.emulateMedia({reducedMotion:'reduce'});});

test('supplier password login stops at the second factor and bad codes do not open the dashboard',async({page})=>{
 const f=await supplier(page,{signed:false});await page.goto('/supplier/login');await page.getByLabel('Company email',{exact:true}).fill(user.email);await page.getByLabel('Password',{exact:true}).fill('synthetic-supplier-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page).toHaveURL(/\/supplier\/two-factor/);await expect(page.getByRole('heading',{name:'Verify your sign-in',exact:true})).toBeVisible();expect(f.writes).toHaveLength(1);expect(f.writes[0].input.supportsTwoFactor).toBe(true);await accessible(page);
 await page.getByLabel('Security or recovery code',{exact:true}).fill('000000');await page.getByRole('button',{name:'Verify and sign in',exact:true}).click();await expect(page.getByRole('status')).toContainText('invalid');await expect(page).toHaveURL(/\/supplier\/two-factor/);await expect(page.getByLabel('Security or recovery code',{exact:true})).toHaveValue('');
 await page.getByLabel('Security or recovery code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify and sign in',exact:true}).click();await expect(page).toHaveURL(/\/supplier\/dashboard/);expect(f.writes.filter(write=>write.path==='/api/supplier-two-factor')).toHaveLength(2);
});

test('supplier authenticator setup verifies password, confirms a code and shows recovery codes once',async({page})=>{
 const f=await supplier(page);await page.goto('/supplier/dashboard?tab=settings');const panel=page.locator('.supplier-security');await expect(panel.getByRole('button',{name:'Start two-factor setup',exact:true})).toBeVisible();expect(f.writes).toHaveLength(0);
 await expect(panel.locator('option[value=email]')).toBeDisabled();await panel.getByLabel('Current password',{exact:true}).fill('incorrect-password');await panel.getByRole('button',{name:'Start two-factor setup',exact:true}).click();await expect(panel.getByRole('status')).toContainText('incorrect');await expect(panel.locator('.supplier-factor-qr')).toHaveCount(0);
 await panel.getByLabel('Current password',{exact:true}).fill('synthetic-supplier-password');await panel.getByRole('button',{name:'Start two-factor setup',exact:true}).click();await expect(panel.locator('.supplier-factor-qr')).toBeVisible();await expect(panel.locator('.supplier-factor-secret')).toHaveText('SYNTHETIC-SETUP-KEY');await expect(panel.getByRole('status')).toContainText('not changed until');
 await accessible(page);await panel.getByLabel('Six-digit setup code',{exact:true}).fill('123456');await panel.getByRole('button',{name:'Enable two-factor authentication',exact:true}).click();await expect(panel.getByRole('heading',{name:'Save your recovery codes',exact:true})).toBeVisible();await expect(panel.getByRole('button',{name:'Done',exact:true})).toBeDisabled();await accessible(page);
 expect(await page.evaluate(()=>JSON.stringify({...localStorage,...sessionStorage}).includes('SYNTHETIC-SETUP-KEY'))).toBe(false);
 await panel.getByRole('checkbox',{name:'I have saved my recovery codes.',exact:true}).check();await panel.getByRole('button',{name:'Done',exact:true}).click();await expect(panel).toContainText('Enabled: authenticator app');await expect(panel.locator('.supplier-recovery-codes')).toHaveCount(0);
 await panel.getByRole('combobox',{name:'Security action',exact:true}).selectOption('disable');await panel.getByLabel('Current password',{exact:true}).fill('synthetic-supplier-password');await panel.getByLabel('Authenticator or recovery code',{exact:true}).fill(codes[0]);await panel.getByRole('button',{name:'Confirm security change',exact:true}).click();await expect(panel.getByRole('button',{name:'Start two-factor setup',exact:true})).toBeVisible();expect(f.writes.at(-1).input.action).toBe('disable');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await accessible(page);
});

test('email factor codes are requested explicitly and management follows the selected action',async({page})=>{
 const f=await supplier(page,{method:'email',emailAvailable:true});await page.goto('/supplier/dashboard?tab=settings');const panel=page.locator('.supplier-security');await expect(panel).toContainText('Enabled: verified email');expect(f.writes).toHaveLength(0);
 await panel.getByRole('combobox',{name:'Security action',exact:true}).selectOption('disable');await panel.getByLabel('Current password',{exact:true}).fill('synthetic-supplier-password');await panel.getByRole('button',{name:'Email a security code',exact:true}).click();await expect(panel.getByRole('status')).toContainText('queued');expect(f.writes[0].input).toMatchObject({action:'begin_manage',change:'disable'});
 await accessible(page);await panel.getByLabel('Email or recovery code',{exact:true}).fill('123456');await panel.getByRole('button',{name:'Confirm security change',exact:true}).click();await expect(panel.getByRole('button',{name:'Start two-factor setup',exact:true})).toBeVisible();expect(f.writes[1].input).toMatchObject({action:'disable',managementToken:'c'.repeat(64)});
});
