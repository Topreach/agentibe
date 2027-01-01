import {smtpDiagnostic} from '../src/shared/configuration.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHmac} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema,SHARED_SCHEMA_VERSION} from '../src/shared/schema.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {SharedWorker} from '../src/shared/worker.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture} from './registry-fixture.mjs';
import {paystackReceipt} from '../src/paystack-settings.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
const keyRing={current:'config-fixture',keys:{'config-fixture':randomBytes(32)}},password='configuration-admin-password-long-enough',smtpPassword='synthetic-smtp-password-'+randomUUID(),origin='https://agentibe.example';
const general={action:'save_general',expectedRevision:0,brandName:'Agentibe',supportEmail:'support@example.com',publicUrl:origin,defaultLanguage:'en',timeZone:'Asia/Bahrain'};
const smtp={action:'save_smtp',expectedRevision:0,host:'mail.example.com',port:587,username:'mail-account',fromName:'Agentibe',fromEmail:'support@example.com',replyTo:'',password:smtpPassword};
async function fixture(role='owner'){
 const sent=[],connections=[];let verifies=0;const configurationOptions={resolve:async()=>[{address:'93.184.216.34',family:4}],transportFactory:input=>{connections.push(input);return {verify:async()=>{verifies++;},sendMail:async message=>{sent.push(message);return {accepted:[message.to]};},close(){}};}};
 const services=await createSharedServices({store,keyRing,publicOrigin:origin,pushEnv:{},mailEnabled:true,configurationOptions}),auth=services.administrators,email=randomUUID()+'@example.com',user=await auth.create(email,password,role),login=await auth.login({email,password},randomUUID()),setup=await auth.enrollment(login.challengeToken),signed=await auth.complete(login.challengeToken,auth.totp(user,setup.secret).generate({timestamp:await auth.now()}),'enroll');
 return {services,auth,user,token:signed.token,codes:signed.recoveryCodes,configuration:services.configuration,sent,connections,verifies:()=>verifies};
}
async function prepareMail(f){let snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision});await f.configuration.apply(f.token,{action:'verify_smtp'});snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{action:'save_mail',expectedRevision:snapshot.mail.revision,outboundEnabled:true,inboundEnabled:false,receivingEmail:''});}
test('configuration reuses validated fields, encrypts secrets and rejects stale revisions',async()=>{
 const f=await fixture(),current=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...general,expectedRevision:current.general.revision});
 let snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision});snapshot=await f.configuration.snapshot(f.token);assert.equal(snapshot.smtp.passwordStored,true);assert.ok(!JSON.stringify(snapshot).includes(smtpPassword));
 const rows=(await store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='admin_config' AND tenant_id='platform'")).rows;assert.ok(!JSON.stringify(rows).includes(smtpPassword));
 await assert.rejects(f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision-1}),e=>e.status===409);
 await assert.rejects(f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision,host:'127.0.0.1'}),/public SMTP/);
 await assert.rejects(f.configuration.apply(f.token,{...general,expectedRevision:snapshot.general.revision,timeZone:'Not/A_Timezone'}),/time zone/);
});

test('Paystack credentials remain encrypted and webhook receipts persist without enabling billing',async()=>{
 const f=await fixture(),key='sk_'+'test_'+randomBytes(20).toString('hex'),secret='whsec_'+randomBytes(20).toString('hex');
 let state=(await f.configuration.snapshot(f.token)).paystack;
 await f.configuration.apply(f.token,{action:'save_paystack',expectedRevision:state.revision,mode:'test',secretKey:key,webhookSecret:secret});
 state=(await f.configuration.snapshot(f.token)).paystack;assert.equal(state.secretStored,true);assert.ok(!JSON.stringify(state).includes(key));
 const record=await store.get('admin_config','platform','paystack');assert.ok(!JSON.stringify(record).includes(key));assert.ok(!JSON.stringify(record).includes(secret));
 f.configuration.paystackFetch=async()=>({ok:true,json:async()=>({status:true,data:[]})});
 await f.configuration.apply(f.token,{action:'verify_paystack',expectedRevision:state.revision});assert.equal((await f.configuration.snapshot(f.token)).paystack.verification.status,'verified');
 const raw=Buffer.from('{"event":"ping","data":{}}'),timestamp=String(Math.floor(Date.now()/1000)),header='t='+timestamp+',v1=whk_fixture:'+createHmac('sha512',secret).update(timestamp+'.').update(raw).digest('hex');
 const saved=await f.configuration.read('paystack');await f.configuration.recordPaystackReceipt(paystackReceipt(raw,{'paystack-signature':header},saved),saved.row.revision);
 state=(await f.configuration.snapshot(f.token)).paystack;assert.equal(state.webhook.status,'signature_verified');assert.equal(state.collectionEnabled,false);
 const server=createPreviewServer(f.services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const url='http://127.0.0.1:'+server.address().port+'/api/billing/paystack/webhook';
  const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','paystack-signature':header},body:raw});assert.equal(response.status,200);assert.equal((await response.json()).paymentsApplied,false);
  assert.equal((await fetch(url,{method:'POST',headers:{'content-type':'application/json','paystack-signature':'invalid'},body:raw})).status,401);
 }finally{await new Promise(r=>server.close(r));}
});
test('configuration reads are role scoped and mutations require owner role and recent MFA',async()=>{
 const owner=await fixture(),support=await fixture('support'),auditor=await fixture('auditor');await assert.rejects(support.configuration.snapshot(support.token),e=>e.status===403);assert.equal((await auditor.configuration.snapshot(auditor.token)).storage,'postgres');await assert.rejects(auditor.configuration.apply(auditor.token,general),e=>e.status===403);
 const session=await owner.auth.session(owner.token);await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{verifiedAt}','0'::jsonb) WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[session.session.id]);await assert.rejects(owner.configuration.apply(owner.token,general),e=>e.status===428);
});
test('SMTP verification pins public DNS and enables real account-mail sender only after explicit permission',async()=>{
 const f=await fixture();await assert.rejects(f.configuration.sender().configured(),e=>e.status===503);await assert.rejects(f.configuration.sender().send({to:'first,second@example.com',subject:'Account',text:'Synthetic message'},{idempotencyKey:randomUUID()}),e=>e.status===400);await prepareMail(f);assert.equal(f.verifies(),1);assert.equal(f.connections[0].host,'93.184.216.34');assert.equal(f.connections[0].tls.servername,'mail.example.com');assert.equal(f.connections[0].tls.rejectUnauthorized,true);assert.equal(f.connections[0].requireTLS,true);
 await f.configuration.sender().send({to:'buyer@example.com',subject:'Account verification',text:'Synthetic test message'},{idempotencyKey:randomUUID()});assert.equal(f.sent.length,1);assert.equal(f.sent[0].disableFileAccess,true);assert.equal(f.sent[0].disableUrlAccess,true);
 const snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision,password:''});assert.equal((await f.configuration.snapshot(f.token)).mail.outboundEnabled,false);await assert.rejects(f.configuration.sender().configured(),e=>e.status===503);
});
test('private DNS and settings changes during verification cannot mark SMTP ready',async()=>{
 const f=await fixture();let snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision});f.configuration.resolve=async()=>[{address:'127.0.0.1',family:4}];const result=await f.configuration.apply(f.token,{action:'verify_smtp'});assert.equal(result.status,'failed');assert.equal(f.connections.length,0);
 f.configuration.resolve=async()=>[{address:'93.184.216.34',family:4}];f.configuration.transportFactory=()=>({verify:async()=>{snapshot=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:snapshot.smtp.revision,password:'changed-synthetic-password'});},close(){}});
 await assert.rejects(f.configuration.apply(f.token,{action:'verify_smtp'}),e=>e.status===409);assert.equal((await f.configuration.snapshot(f.token)).smtp.verification,undefined);
});
test('template validation and sample previews never send mail and remain separate from the disabled incoming relay',async()=>{
 const f=await fixture(),snapshot=await f.configuration.snapshot(f.token),template=snapshot.templates[0];await f.configuration.apply(f.token,{action:'save_template',id:template.id,expectedRevision:template.revision,subject:'Hello {{brand_name}}',body:'Hello {{company_name}}'});
 const preview=await f.configuration.apply(f.token,{action:'preview_template',id:template.id,subject:'Hello {{brand_name}}',body:'Hello {{company_name}}'});assert.equal(preview.sent,false);assert.equal(preview.sample,true);assert.equal(f.sent.length,0);
 await assert.rejects(f.configuration.apply(f.token,{action:'save_template',id:template.id,expectedRevision:template.revision+1,subject:'{{unknown_variable}}',body:'Message'}),/Unsupported template variable/);
 await assert.rejects(f.configuration.apply(f.token,{action:'save_mail',expectedRevision:snapshot.mail.revision,outboundEnabled:false,inboundEnabled:true,receivingEmail:'support@example.com',webhookSecret:'x'.repeat(40)}),e=>e.status===503);
});
test('factory-managed account recovery checks permission before tokens and delivers using shared configuration',async()=>{
 const f=await fixture(),supplier=await registryFixture(store,{verified:false}),user=await supplier.auth.user(supplier.id),mail=f.services.accountMail;
 let snapshot=await f.configuration.snapshot(f.token);if(snapshot.mail.outboundEnabled)await f.configuration.apply(f.token,{action:'save_mail',expectedRevision:snapshot.mail.revision,outboundEnabled:false,inboundEnabled:false,receivingEmail:''});
 await assert.rejects(mail.requestReset({email:user.email},randomUUID()),e=>e.status===503);await prepareMail(f);await mail.requestReset({email:user.email},randomUUID());const worker=new SharedWorker({store,handlers:{supplier_account_mail:mail.handler()}});await worker.once();assert.equal(f.sent.length,1);assert.ok(f.sent[0].text.includes(origin+'/supplier/reset-password#token='));
});
test('configuration HTTP is protected by the admin session and returns only redacted settings',async()=>{
 const f=await fixture(),server=createPreviewServer(f.services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port,headers={'X-Forwarded-Host':'agentibe.example',Cookie:'agentibe_admin_session='+f.token};
 try{assert.equal((await fetch(base+'/api/admin/configuration',{headers:{'X-Forwarded-Host':'agentibe.example'}})).status,401);const response=await fetch(base+'/api/admin/configuration',{headers});assert.equal(response.status,200);assert.ok(!(await response.text()).includes(smtpPassword));}finally{await new Promise(resolve=>server.close(resolve));}
});

test('configuration and its audit commit together, including encrypted large credentials',async()=>{
 const f=await fixture(),before=await f.configuration.snapshot(f.token),original=f.auth.audit;f.auth.audit=async()=>{throw Error('injected configuration audit failure');};
 await assert.rejects(f.configuration.apply(f.token,{...general,brandName:'Should roll back',expectedRevision:before.general.revision}),/injected/);f.auth.audit=original;assert.deepEqual((await f.configuration.snapshot(f.token)).general,before.general);
 const value='Z'.repeat(4096);await f.configuration.apply(f.token,{...smtp,password:value,expectedRevision:before.smtp.revision});assert.equal((await f.configuration.read('smtp')).secret.password,value);assert.ok(!JSON.stringify(await f.configuration.snapshot(f.token)).includes(value));
});
test('disabled or changed SMTP permission stops a queued send before contacting the provider',async()=>{
 const f=await fixture();await prepareMail(f);const savedFactory=f.configuration.transportFactory;f.configuration.transportFactory=options=>{const transport=savedFactory(options),oldSend=transport.sendMail;return {...transport,sendMail:async message=>oldSend(message)};};
 // A settings change during DNS resolution must be caught by the final recheck.
 f.configuration.resolve=async()=>{const settings=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{action:'save_mail',expectedRevision:settings.mail.revision,outboundEnabled:false,inboundEnabled:false,receivingEmail:''});return [{address:'93.184.216.34',family:4}];};
 await assert.rejects(f.configuration.sender().send({to:'buyer@example.com',subject:'Private account',text:'Synthetic content'},{idempotencyKey:randomUUID()}),e=>[409,503].includes(e.status));assert.equal(f.sent.length,0);
});
test('HTTP configuration tells the client when a fresh password/MFA proof is required',async()=>{
 const f=await fixture(),session=await f.auth.session(f.token);await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{verifiedAt}','0'::jsonb) WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[session.session.id]);
 const server=createPreviewServer(f.services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port;
 try{const response=await fetch(base+'/api/admin/configuration',{method:'POST',headers:{'X-Forwarded-Host':'agentibe.example',Cookie:'agentibe_admin_session='+f.token,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(general)});assert.equal(response.status,428);assert.equal((await response.json()).reauthRequired,true);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('opt-in configuration workspace serves existing admin pages using shared sessions and exposes only supported sections',async()=>{
 const f=await fixture(),services=await createSharedServices({store,keyRing,publicOrigin:origin,pushEnv:{},adminWorkspaceEnabled:true}),server=createPreviewServer(services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port,headers={'X-Forwarded-Host':'agentibe.example',Cookie:'agentibe_admin_session='+f.token};
 try{assert.equal((await fetch(base+'/admin/login',{headers,redirect:'manual'})).status,200);assert.equal((await fetch(base+'/admin',{headers:{'X-Forwarded-Host':'agentibe.example'},redirect:'manual'})).status,303);assert.equal((await fetch(base+'/admin',{headers,redirect:'manual'})).status,200);
 const session=await (await fetch(base+'/api/admin/session',{headers})).json();assert.deepEqual(session.user.availableSections,['overview','suppliers','buyers','support','complaints','queries','connections','finance','attribution','reviews','email','audit','leads','rates','configuration','security']);const overview=await (await fetch(base+'/api/admin/dashboard',{headers})).json();assert.equal(overview.storage,'postgres');assert.deepEqual(overview.unavailableAreas,[]);assert.equal(overview.scope,'shared_operations_workspace');const settings=await (await fetch(base+'/api/admin/configuration',{headers})).json();assert.ok(settings.availableSections.includes('billing'));assert.ok(settings.availableSections.includes('readiness'));assert.ok(settings.availableSections.includes('social'));const reportResponse=await fetch(base+'/api/admin/readiness',{headers});assert.equal(reportResponse.status,200);const report=await reportResponse.json();assert.equal(report.storage,'postgres');assert.equal(report.schemaVersion,SHARED_SCHEMA_VERSION);assert.equal(report.checks.length,8);assert.equal(report.productionReleaseApproved,false);assert.ok(report.checkedAt);assert.equal((await fetch(base+'/api/admin/readiness',{headers:{'X-Forwarded-Host':'agentibe.example'}})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

test('server mail permission cannot be bypassed by saved admin settings',async()=>{
 const f=await fixture();await prepareMail(f);const gated=await createSharedServices({store,keyRing,publicOrigin:origin,pushEnv:{},mailEnabled:false});assert.equal((await gated.configuration.snapshot(f.token)).emailDispatchEnabled,false);await assert.rejects(gated.configuration.sender().configured(),e=>e.status===503);await assert.rejects(gated.accountMail.requestReset({email:'synthetic@example.com'},randomUUID()),e=>e.status===503);
});

test('shared social links persist with owner checks and publish no private configuration',async()=>{
 const f=await fixture(),s=await f.configuration.snapshot(f.token);
 assert.ok(s.availableSections.includes('google'));assert.ok(s.availableSections.includes('readiness'));assert.ok(s.availableSections.includes('social'));assert.ok(s.availableSections.includes('billing'));
 await f.configuration.apply(f.token,{action:'save_social',expectedRevision:s.social.revision,linkedin:'https://www.linkedin.com/company/agentibe'});
 const value=await f.configuration.publicSocial();assert.deepEqual(value,{links:[{id:'linkedin',label:'LinkedIn',url:'https://www.linkedin.com/company/agentibe'}]});
 await assert.rejects(f.configuration.apply(f.token,{action:'save_social',expectedRevision:s.social.revision,x:'https://x.com/agentibe'}),e=>e.status===409);
 const auditor=await fixture('auditor');await assert.rejects(auditor.configuration.apply(auditor.token,{action:'save_social',expectedRevision:1}),e=>e.status===403);
 const server=createPreviewServer(f.services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const base='http://127.0.0.1:'+server.address().port,response=await fetch(base+'/api/public/social-links');assert.equal(response.status,200);assert.deepEqual(await response.json(),value);const rejected=await fetch(base+'/api/public/social-links',{method:'POST'});assert.equal(rejected.status,405);}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});

test('SMTP guided save verifies and authorises outbound without enabling incoming',async()=>{const f=await fixture(),before=await f.configuration.snapshot(f.token);const result=await f.configuration.apply(f.token,{...smtp,action:'save_smtp_connect',expectedRevision:before.smtp.revision});assert.equal(result.status,'verified');assert.equal(result.sent,false);const state=await f.configuration.snapshot(f.token);assert.equal(state.mail.outboundEnabled,true);assert.equal(state.mail.inboundEnabled,false);assert.equal(f.sent.length,0);});

test('automatic email previews resolve new variables and keep secure links out of subject headers',async()=>{const f=await fixture();const state=await f.configuration.snapshot(f.token);for(const id of ['email_verification','password_reset','password_changed','support_received','complaint_received']){const template=state.templates.find(t=>t.id===id);assert.equal(template.delivery,'connected_queue');const preview=await f.configuration.apply(f.token,{action:'preview_template',id,subject:template.subject,body:template.body});assert.ok(!preview.body.includes('undefined'));assert.equal(preview.sent,false);}await assert.rejects(f.configuration.apply(f.token,{action:'save_template',id:'password_reset',expectedRevision:0,subject:'Reset {{action_url}}',body:'Open {{action_url}}'}),/message body/);});

test('incoming connection needs complete relay details and preserves the outgoing connection',async()=>{const f=await fixture();await prepareMail(f);let state=await f.configuration.snapshot(f.token);await assert.rejects(f.configuration.apply(f.token,{action:'save_incoming_connection',expectedRevision:state.mail.revision,receivingEmail:'support@example.com',webhookSecret:'test-incoming-secret-32-characters-long'}),e=>e.status===503);f.configuration.inboundGate=true;await assert.rejects(f.configuration.apply(f.token,{action:'save_incoming_connection',expectedRevision:state.mail.revision,receivingEmail:'support@example.com'}),/signing secret/);await f.configuration.apply(f.token,{action:'save_incoming_connection',expectedRevision:state.mail.revision,receivingEmail:'support@example.com',webhookSecret:'test-incoming-secret-32-characters-long'});state=await f.configuration.snapshot(f.token);assert.equal(state.mail.outboundEnabled,true);assert.equal(state.mail.inboundEnabled,true);assert.equal(state.mail.secretStored,true);});

test('SMTP setup validates all required sender and login details before saving or connecting',async()=>{const f=await fixture();const before=await f.configuration.snapshot(f.token);for(const invalid of [{fromEmail:''},{username:''},{host:''},{password:'',clearPassword:true},{fromEmail:'first,second@example.com'},{replyTo:'first;second@example.com'}]){await assert.rejects(f.configuration.apply(f.token,{...smtp,action:'save_smtp_connect',expectedRevision:before.smtp.revision,...invalid}));assert.equal((await f.configuration.snapshot(f.token)).smtp.revision,before.smtp.revision);}assert.equal(f.connections.length,0);});
test('SMTP errors are actionable and sanitised, and TLS port choices use matching transport modes',async()=>{const f=await fixture();let state=await f.configuration.snapshot(f.token);await f.configuration.apply(f.token,{...smtp,expectedRevision:state.smtp.revision});f.configuration.transportFactory=()=>({verify:async()=>{throw Object.assign(Error('PRIVATE smtp-user password response'),{code:'EAUTH',response:'PRIVATE credentials'});},close(){}});const result=await f.configuration.apply(f.token,{action:'verify_smtp'});assert.equal(result.status,'failed');assert.equal(result.code,'authentication');assert.ok(!JSON.stringify(result).includes('PRIVATE'));assert.match(result.summary,/SMTP username/);const transports=[];f.configuration.transportFactory=options=>{transports.push(options);return {close(){}};};for(const port of [465,587]){const t=await f.configuration.transport({data:{...smtp,port},secret:{password:'synthetic'}});t.close();}assert.equal(transports[0].secure,true);assert.equal(transports[0].requireTLS,false);assert.equal(transports[1].secure,false);assert.equal(transports[1].requireTLS,true);for(const [code,category] of [['EDNS','dns'],['ETLS','tls'],['ETIMEDOUT','timeout'],['ECONNREFUSED','connection'],['SMTP_UNSAFE_HOST','hostname']])assert.equal(smtpDiagnostic({code,message:'SECRET'}).code,category);});
