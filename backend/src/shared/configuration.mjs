import {AdminConfiguration,emailTemplateDefaults} from '../admin-configuration.mjs';
import {publicSocialLinks} from '../social-links.mjs';
import {adminRoles} from '../admin-auth.mjs';
import {lookup} from 'node:dns/promises';
import {isPublicAddress} from '../connections/transport.mjs';
import nodemailer from 'nodemailer';
import {SharedAdmission} from './admission.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const ids=['supplier_policy','social','general','google','smtp','mail',...Object.keys(emailTemplateDefaults).map(id=>'template:'+id)];
/** Reuses the existing validation domain without constructing a SQLite store. */
export class SharedConfiguration {
 constructor({store,auth,resolve=lookup,transportFactory=nodemailer.createTransport,outboundGate=true,inboundGate=false}){Object.assign(this,{store,auth,resolve,transportFactory});this.outboundGate=outboundGate===true;this.inboundGate=inboundGate===true;this.admission=new SharedAdmission({store});}
 async records(client=this.store.pool){const rows=(await client.query("SELECT id,revision,data FROM agentibe_shared_documents WHERE domain='admin_config' AND tenant_id='platform' AND id=ANY($1::text[])",[ids])).rows;return new Map(rows.map(row=>[row.id,row]));}
 context(rows){
  const domain=Object.create(AdminConfiguration.prototype),writes=[];
  domain.read=id=>{const row=rows.get(id);if(!row)return {row:null,data:null,secret:{}};const revision=Number(row.revision);if(!Number.isSafeInteger(revision))throw fail('Configuration revision requires reconciliation.',409);return {row:{revision,updated_at:row.data.at},data:structuredClone(row.data.value),secret:this.auth.open('configuration:'+id,row.data.envelope)};};
  domain.write=(id,data,secret,expectedRevision,actor)=>{domain.admin(actor);if(!ids.includes(id))throw fail('Unknown configuration section.');if(expectedRevision!==(domain.read(id).row?.revision||0))throw fail('Settings changed in another session. Reload before saving.',409);writes.push({id,value:structuredClone(data),secret:structuredClone(secret)});return {saved:true};};
  domain.audit=()=>{};return {domain,writes};
 }
 async actor(token,write=false,client=null){const user=write?await this.auth.recent(token):await this.auth.session(token,{...(client?{client}:{})});if(!user)throw fail('Private admin sign-in required.',401);if(!adminRoles[user.operatorRole]?.includes('configuration')||write&&user.operatorRole!=='owner')throw fail('Your operator role does not permit this configuration action.',403);return user;}
 async snapshot(token){await this.actor(token);const result=this.context(await this.records()).domain.snapshot({id:'shared-configuration-reader',role:'admin'});const deliveryReady=this.outboundGate&&result.mail.outboundEnabled&&result.smtp.verification?.status==='verified';return {...result,storage:'postgres',google:{...result.google,managed:true,source:'shared_admin'},availableSections:['general','google','smtp','templates','billing','security','readiness','social','supplier_policy'],emailDispatchEnabled:deliveryReady,emailReceivingEnabled:this.inboundGate&&result.mail.inboundEnabled,mail:{...result.mail,outboundEnabled:deliveryReady,requestedOutboundEnabled:result.mail.outboundEnabled,runtimeDeliveryEnabled:this.outboundGate,inboundEnabled:this.inboundGate&&result.mail.inboundEnabled,inboundImplemented:this.inboundGate},templates:result.templates.map(t=>({...t,delivery:['email_verification','password_reset','password_changed','support_received','complaint_received','buyer_support_reply','supplier_support_reply','supplier_activity','buyer_enquiry','pilot_approved','pilot_active','api_failure','api_recovered','supplier_query','commission_statement'].includes(t.id)?'connected_queue':'template_library'})),emailChannels:{inAppSupport:true,inAppComplaints:true,outbound:{status:'account_mail_connected',smtpVerificationIsDelivery:false},inbound:{status:this.inboundGate?'configured_relay':'disabled',mailboxConnected:false,relayEnabled:this.inboundGate&&result.mail.inboundEnabled},deliveryLogs:true,bounceHandling:true},paymentsEnabled:false};}
 async read(id,client=this.store.pool){if(!ids.includes(id))throw fail('Unknown configuration section.');return this.context(await this.records(client)).domain.read(id);}
 async publicSocial(){const row=await this.store.get('admin_config','platform','social');return publicSocialLinks(row?.data?.value||{});}
 async google(){const saved=await this.read('google');return {clientId:saved.data?.clientId,clientSecret:saved.secret.clientSecret,redirectUri:saved.data?.redirectUri,configured:saved.data?.enabled===true&&!!(saved.data.clientId&&saved.secret.clientSecret&&saved.data.redirectUri),source:'shared_admin',revision:saved.row?.revision||0};}
 async authorizedWrite(client,token){const user=await this.auth.session(token,{client});if(!user)throw fail('Admin session expired.',401);const row=await this.auth.row('admin_identity',user.id,client,true);if(!row?.data.active||row.data.version!==user.version||row.data.operatorRole!=='owner')throw fail('Owner permission changed.',403);if(user.session.data.verifiedAt<await this.auth.now(client)-300000)throw fail('Confirm your password and authenticator before this change.',428);return user;}
 async write(client,rows,change,actor){const row=rows.get(change.id),saved=await this.store.put('admin_config','platform',change.id,{value:change.value,envelope:this.auth.seal('configuration:'+change.id,change.secret),at:new Date(await this.auth.now(client)).toISOString(),actorId:actor.id},{client,revision:row?.revision||'0'});await this.auth.audit(client,actor.id,'configuration_saved',change.id);return saved;}
 async apply(token,input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw fail('Choose a configuration action.');
  if(input.action==='preview_template'){await this.actor(token);return this.context(await this.records()).domain.preview(input,{role:'admin',id:'template-preview'});}
  await this.actor(token,true);
  if(input.action==='verify_smtp')return this.verifySmtp(token);
  if(input.action==='save_smtp_connect'){await this.apply(token,{...input,action:'save_smtp'});const verification=await this.verifySmtp(token);if(verification.status==='verified'&&input.enableOutgoing===true&&this.outboundGate){await this.store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('shared-platform-configuration'))");const user=await this.authorizedWrite(client,token),rows=await this.records(client),{domain}=this.context(rows),smtp=domain.read('smtp'),mail=domain.read('mail');if(smtp.data?.verification?.checkedAt!==verification.checkedAt||smtp.data?.verification?.status!=='verified')throw fail('SMTP settings changed. Verify again.',409);await this.write(client,rows,{id:'mail',value:{...(mail.data||{}),outboundEnabled:true,inboundEnabled:mail.data?.inboundEnabled===true},secret:mail.secret},user);});}return {...verification,saved:true,outboundEnabled:this.outboundGate&&input.enableOutgoing===true&&verification.status==='verified',runtimeBlocked:!this.outboundGate};}
  if(input.action==='save_mail'&&(typeof input.outboundEnabled!=='boolean'||typeof input.inboundEnabled!=='boolean'))throw fail('Choose valid email delivery permissions.');
  if(input.action==='save_mail'&&input.inboundEnabled===true&&!this.inboundGate)throw fail('Enable the incoming relay in private server configuration first.',503);
  return this.store.transaction(async client=>{
   await client.query("SELECT pg_advisory_xact_lock(hashtext('shared-platform-configuration'))");const user=await this.authorizedWrite(client,token),rows=await this.records(client),{domain,writes}=this.context(rows),result=await domain.act(input,{id:user.id,role:'admin'});
   for(const change of writes)await this.write(client,rows,change,user);
   // Editing SMTP invalidates connection verification and turns off permission.
   if(writes.some(change=>change.id==='smtp')&&domain.read('mail').data?.outboundEnabled){const mail=domain.read('mail');await this.write(client,rows,{id:'mail',value:{...mail.data,outboundEnabled:false},secret:mail.secret},user);}
   return result;
  });
 }
 async transport(saved){
  if(!saved.data?.host||!saved.secret.password)throw fail('Save SMTP settings and a password first.');
  let timer;const records=await Promise.race([this.resolve(saved.data.host,{all:true,verbatim:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail('SMTP DNS lookup timed out.',503)),5000);})]).finally(()=>clearTimeout(timer));
  if(!records.length||records.some(record=>!isPublicAddress(record.address)))throw fail('SMTP hostname must resolve only to public addresses.');const record=records.find(r=>r.family===4)||records[0],c=saved.data;
  return this.transportFactory({host:record.address,port:c.port,secure:c.port===465,requireTLS:true,tls:{servername:c.host,rejectUnauthorized:true,minVersion:'TLSv1.2'},auth:{user:c.username,pass:saved.secret.password},connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false,disableFileAccess:true,disableUrlAccess:true});
 }
 async verifySmtp(token){
  await this.actor(token,true);const lease=await this.admission.acquire('shared-smtp-verification',1,{leaseMs:30000});if(!lease)throw fail('SMTP verification is busy. Retry shortly.',429);
  let transport,timer;try{
   const saved=await this.read('smtp');if(!saved.row)throw fail('Save SMTP settings first.');let status='failed',summary='SMTP verification failed. Check host, TLS, credentials and network access.';
   try{transport=await this.transport(saved);await Promise.race([transport.verify(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('smtp_timeout')),12000);})]);status='verified';summary='Connection, TLS and authentication verified. No email was sent; delivery is not established.';}catch{}finally{clearTimeout(timer);transport?.close();}
   const verification={status,checkedAt:new Date(await this.auth.now()).toISOString(),summary};
   await this.store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('shared-platform-configuration'))");await this.admission.assert(lease,{client,lock:true});const user=await this.authorizedWrite(client,token),rows=await this.records(client);if(String(rows.get('smtp')?.revision)!==String(saved.row.revision))throw fail('SMTP settings changed during verification. Retry the current settings.',409);await this.write(client,rows,{id:'smtp',value:{...saved.data,verification},secret:saved.secret},user);await this.admission.assert(lease,{client,lock:true});});
   return {...verification,sent:false};
  }finally{await this.admission.release(lease);}
 }
 async mailReady(){if(!this.outboundGate)throw fail('Email sending needs activation on your hosting server. Ask your administrator to enable it, then try again.',503);const rows=await this.records(),domain=this.context(rows).domain,smtp=domain.read('smtp');if(!domain.mailStatus().outboundEnabled||smtp.data?.verification?.status!=='verified'||!smtp.secret.password)throw fail('Account email delivery is not configured.',503);return {smtp,mail:domain.read('mail')};}
 sender(){return {configured:()=>this.mailReady(),send:async(message,{idempotencyKey,signal}={})=>{
  if(signal?.aborted)throw fail('Email delivery cancelled.',503);if(!/^[-a-f0-9]{36}$/.test(idempotencyKey||'')||typeof message.to!=='string'||! /^[^\s<>@\r\n]+@[^\s<>@\r\n]+\.[^\s<>@\r\n]+$/.test(message.to)||message.to.length>254||/[,;:"\\\[\]]/.test(message.to)||typeof message.subject!=='string'||!message.subject.trim()||message.subject.length>200||/[\u0000-\u001f]/.test(message.subject)||typeof message.text!=='string'||message.text.includes('\0')||Buffer.byteLength(message.text)>16384)throw fail('Invalid account email envelope.');
  if(message.replyTo!==undefined&&(typeof message.replyTo!=='string'||message.replyTo.length>254||! /^[^\s<>@,;:"\\\[\]\r\n]+@[^\s<>@,;:"\\\[\]\r\n]+\.[^\s<>@,;:"\\\[\]\r\n]+$/.test(message.replyTo)))throw fail('Invalid reply address.');const initial=await this.mailReady();let transport,timer;try{transport=await this.transport(initial.smtp);const latest=await this.mailReady();if(latest.smtp.row.revision!==initial.smtp.row.revision||latest.mail.row.revision!==initial.mail.row.revision||signal?.aborted)throw fail('Email settings changed before delivery.',409);
   const c=latest.smtp.data,result=await Promise.race([transport.sendMail({from:{name:c.fromName,address:c.fromEmail},to:message.to,subject:message.subject,text:message.text,replyTo:message.replyTo||c.replyTo||undefined,messageId:'<agentibe-'+idempotencyKey+'@'+c.fromEmail.split('@')[1]+'>',disableFileAccess:true,disableUrlAccess:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail('Email delivery outcome is unknown.',503)),12000);})]);if(!result.accepted?.length)throw fail('Email recipient was not accepted.',503);if(signal?.aborted)throw fail('Email delivery outcome is unknown.',503);return {submitted:true};
  }finally{clearTimeout(timer);transport?.close();}
 }};}
}
