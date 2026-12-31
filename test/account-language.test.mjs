import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile,readdir} from 'node:fs/promises';
import {accountLanguage,requestLanguage,arabicAccountTemplates,securityCodeMail} from '../backend/src/account-language.mjs';
import {SharedAccountLanguage} from '../backend/src/shared/account-language.mjs';
import {SharedAccountMail} from '../backend/src/shared/account-mail.mjs';
import {brandedEmail} from '../backend/src/email-branding.mjs';
import {localizedRegistrationTerms,registrationTerms,termsDigest} from '../backend/src/supplier-registration.mjs';
import {createHash} from 'node:crypto';

test('Arabic registration translation preserves the accepted canonical version and digest',()=>{const translated=localizedRegistrationTerms('ar');assert.equal(translated.version,registrationTerms.version);assert.equal(translated.sections.length,registrationTerms.sections.length);assert.equal(translated.original,registrationTerms);assert.equal(localizedRegistrationTerms('en'),registrationTerms);assert.equal(termsDigest,createHash('sha256').update(JSON.stringify(registrationTerms)).digest('hex'));});

test('language selection accepts supported tags, honors explicit preference and respects header weighting',()=>{
 assert.equal(accountLanguage('ar-BH'),'ar');assert.equal(accountLanguage('arbitrary'),'en');assert.equal(accountLanguage('<script>'),'en');
 assert.equal(requestLanguage({headers:{cookie:'other=x; agentibe_locale=ar','accept-language':'en'}}),'ar');
 assert.equal(requestLanguage({headers:{'accept-language':'fr;q=1, en;q=0.8, ar-BH;q=0.9'}}),'ar');
 assert.equal(requestLanguage({headers:{'accept-language':'ar;q=0,en;q=0.2'}}),'en');
 assert.equal(requestLanguage({headers:{'x-agentibe-mobile':'supplier','accept-language':'ar',cookie:'agentibe_locale=en'}}),'ar');
});
test('catalog has consistent stable keys and only plain translated messages',async()=>{
 const context=vm.createContext({});vm.runInContext(await readFile(new URL('../public/locale-catalog.js',import.meta.url),'utf8'),context);
 const {ar,ids,key}=context.AgentibeMessages;
 for(const [en,translation]of Object.entries(ar)){assert.equal(ids[key(en)],en);assert.ok(translation.trim());assert.doesNotMatch(translation,/<script|onerror=|javascript:/i);assert.deepEqual(en.match(/\{[a-zA-Z]\w*\}/g)?.sort()||[],translation.match(/\{[a-zA-Z]\w*\}/g)?.sort()||[]);}
 assert.match(ar['Sign in'],/[\u0600-\u06ff]/);
});
test('public translation markers resolve and Arabic captions keep the original timeline',async()=>{const context=vm.createContext({});vm.runInContext(await readFile(new URL('../public/locale-catalog.js',import.meta.url),'utf8'),context);const publicDir=new URL('../public/',import.meta.url),files=(await readdir(publicDir)).filter(file=>/\.(html|js)$/.test(file));const sources=await Promise.all(files.map(async file=>({file,source:await readFile(new URL(file,publicDir),'utf8')})));for(const {file,source}of sources)for(const match of source.matchAll(/data-i18n(?:-(?:placeholder|aria-label|title|alt))?=\\?["'](m[a-f0-9]+)\\?["']/g))assert.ok(context.AgentibeMessages.ids[match[1]],file+': '+match[1]);const [en,ar]=await Promise.all(['en','ar'].map(language=>readFile(new URL('../public/media/agentibe-overview-'+language+'-v2.vtt',import.meta.url),'utf8')));const timing=text=>text.split('\n').filter(line=>line.includes(' --> '));assert.deepEqual(timing(ar),timing(en));assert.match(ar,/[\u0600-\u06ff]/);});
function preferences(){let saved=null;const writes=[],auth={session:async token=>token==='signed-in'?{id:'owner'}:null,user:async()=>({id:'owner'}),limit:async()=>{}},store={pool:{query:async()=>({rows:saved?[{data:saved}]:[]})},transaction:fn=>fn({}),put:async(...args)=>{writes.push(args);saved=args[3];}};return {service:new SharedAccountLanguage({store,buyers:auth,suppliers:auth,publicOrigin:'https://agentibe.example'}),writes,auth};}
async function call(service,{role='supplier',method='POST',origin='https://agentibe.example',token='signed-in',language='ar'}={}){let result;await service.handle({url:'/api/account-language?role='+role,method,headers:{origin,cookie:'agentibe_'+role+'_session='+token,'content-type':'application/json'}},{},{json:(_res,status,body)=>result={status,body},body:async()=>({language})});return result;}
test('account language is session-owned and unsupported locales and cross-site writes are rejected',async()=>{
 const {service,writes}=preferences();assert.equal((await call(service,{token:'invalid'})).status,401);assert.equal((await call(service,{origin:'https://evil.example'})).status,403);assert.equal((await call(service,{language:'fr'})).status,400);assert.equal((await call(service,{role:'admin'})).status,400);assert.equal(writes.length,0);
 assert.equal((await call(service)).status,200);assert.deepEqual(writes[0].slice(0,4),['account_language','owner','preference',{language:'ar',role:'supplier'}]);assert.equal((await call(service,{method:'GET'})).body.language,'ar');
});
test('a concurrently deleted account cannot recreate a language preference',async()=>{const {service,writes,auth}=preferences();auth.user=async()=>null;assert.equal((await call(service)).status,401);assert.equal(writes.length,0);});
function accountMail(language){const sends=[],store={enqueue:async(_id,_queue,requestId,{envelope})=>({requestId,envelope}),put:async()=>{}},mail=new SharedAccountMail({auth:{role:'supplier',store},keyRing:{current:'test',keys:{test:Buffer.alloc(32,7)}},publicOrigin:'https://agentibe.example',enabled:true,sender:{send:async message=>sends.push(message)},configuration:{read:async key=>({data:key==='general'?{brandName:'Agentibe',supportEmail:'support@agentibe.com'}:{subject:'Custom English subject',body:'Custom English text {{action_url}}'}})}});mail.validMail=async()=>true;return {mail,sends,language};}
test('queued mail freezes the chosen language and Arabic reset keeps the original token, purpose and expiry',async()=>{
 const {mail,sends}=accountMail('ar'),token='a'.repeat(64),scheduled=await mail.schedule({query:async()=>({rows:[{data:{language:'ar'}}]})},{id:'owner',email:'owner@supplier.example'},'password_reset',token);
 const opened=mail.open('owner',scheduled.requestId,scheduled.envelope);assert.equal(opened.language,'ar');assert.equal(opened.token,token);
 await mail.handler()({envelope:scheduled.envelope},{tenantId:'owner',requestId:scheduled.requestId,id:'job',signal:new AbortController().signal,commit:fn=>fn({}, {id:'job'})});
 assert.equal(sends[0].language,'ar');assert.match(sends[0].subject,/كلمة المرور/);assert.ok(sends[0].text.includes('https://agentibe.example/supplier/reset-password?lang=ar#token='+token));assert.match(sends[0].text,/30/);
});
test('English custom templates remain in use and Arabic security emails do not change the code',async()=>{
 const {mail,sends}=accountMail('en'),token='b'.repeat(64),scheduled=await mail.schedule({}, {id:'owner',email:'owner@supplier.example'},'verify_email',token,{language:'en'});
 await mail.handler()({envelope:scheduled.envelope},{tenantId:'owner',requestId:scheduled.requestId,id:'job',signal:new AbortController().signal,commit:fn=>fn({}, {id:'job'})});
 assert.equal(sends[0].subject,'Custom English subject');assert.ok(sends[0].text.includes('/supplier/verify-email#token='+token));
 assert.ok(securityCodeMail('001234','ar').text.includes('001234'));assert.match(arabicAccountTemplates.account_deletion.body,/DELETE/);
});
test('Arabic branded mail sets direction and isolates secure links while escaping supplied HTML',async()=>{
 const result=await brandedEmail({language:'ar',subject:'تأكيد',text:'<img src=x>\n\nhttps://agentibe.example/supplier/verify-email?lang=ar#token=test',origin:'https://agentibe.example'});
 assert.match(result.html,/<html lang="ar" dir="rtl">/);assert.match(result.html,/<a dir="ltr" href="https:\/\/agentibe.example/);assert.match(result.html,/&lt;img src=x&gt;/);assert.doesNotMatch(result.html,/<img src=x>/);
});
