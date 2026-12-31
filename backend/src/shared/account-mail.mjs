import {accountLanguage,arabicAccountTemplates,securityCodeMail} from '../account-language.mjs';
import {emailTemplateDefaults} from '../admin-configuration.mjs';
import {createHash,randomBytes,randomUUID,createCipheriv,createDecipheriv} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const tokenValid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const generic={message:'If this company email has an account, a password reset link will be sent. Check your inbox.'};
export const ACCOUNT_MAIL_SCHEMA=`
CREATE TABLE IF NOT EXISTS agentibe_supplier_email_tokens(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES agentibe_users(id),email TEXT NOT NULL,expires_at TIMESTAMPTZ NOT NULL,used_at TIMESTAMPTZ);
CREATE INDEX IF NOT EXISTS agentibe_supplier_email_tokens_owner ON agentibe_supplier_email_tokens(user_id,expires_at);
`;
export class SharedAccountMail {
 constructor({auth,keyRing,publicOrigin,sender=null,enabled=false,configuration=null}){
  if(!['buyer','supplier'].includes(auth?.role)||!keyRing?.keys||!/^[-a-zA-Z0-9_]{1,40}$/.test(keyRing.current||''))throw Error('Shared account mail configuration required.');
  const origin=new URL(publicOrigin);if(origin.protocol!=='https:'||origin.username||origin.password||origin.search||origin.hash||origin.pathname!=='/')throw Error('A canonical HTTPS application origin is required.');
  this.configuration=configuration;this.origin=origin.origin;this.auth=auth;this.store=auth.store;this.sender=sender;this.enabled=enabled===true;this.kid=keyRing.current;this.keys=new Map();
  for(const [kid,key] of Object.entries(keyRing.keys)){if(!/^[-a-zA-Z0-9_]{1,40}$/.test(kid)||!Buffer.isBuffer(key)||key.length!==32)throw Error('Mail encryption keys must contain 32 bytes.');this.keys.set(kid,Buffer.from(key));}
  if(!this.keys.has(this.kid))throw Error('Current mail encryption key is unavailable.');
 }
 async migrate(){return this.store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-account-mail-schema'))");await client.query(ACCOUNT_MAIL_SCHEMA);});}
 async configured(){if(!this.enabled||typeof this.sender?.send!=='function')throw fail('Account email delivery is not configured. Please try again after email setup.',503);if(this.sender.configured)await this.sender.configured();}
 seal(userId,requestId,input){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',this.keys.get(this.kid),iv);cipher.setAAD(Buffer.from(JSON.stringify(['agentibe-account-mail/1',userId,requestId,this.kid])));
  const bytes=Buffer.concat([cipher.update(JSON.stringify(input),'utf8'),cipher.final()]);return {kid:this.kid,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),cipher:bytes.toString('hex')};
 }
 open(userId,requestId,input){
  try{if(!this.keys.has(input.kid)||! /^[a-f0-9]{24}$/.test(input.iv)||! /^[a-f0-9]{32}$/.test(input.tag)||typeof input.cipher!=='string'||input.cipher.length>16384||! /^(?:[a-f0-9]{2})+$/.test(input.cipher))throw Error();
   const decipher=createDecipheriv('aes-256-gcm',this.keys.get(input.kid),Buffer.from(input.iv,'hex'));decipher.setAAD(Buffer.from(JSON.stringify(['agentibe-account-mail/1',userId,requestId,input.kid])));decipher.setAuthTag(Buffer.from(input.tag,'hex'));
   return JSON.parse(Buffer.concat([decipher.update(Buffer.from(input.cipher,'hex')),decipher.final()]).toString('utf8'));
  }catch{throw Object.assign(fail('Encrypted account email is unavailable.',503),{code:'mail_key_unavailable'});}
 }
 async schedule(client,user,kind,token,extra={}){
  const savedLanguage=extra.language?null:(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='account_language' AND tenant_id=$1 AND id='preference'",[user.id]))?.rows?.[0]?.data?.language;
  const language=accountLanguage(extra.language||savedLanguage);
  const requestId=randomUUID(),envelope=this.seal(user.id,requestId,{kind,email:user.email,token,language,...(kind==='supplier_mfa_code'?{code:extra.code}:{})});
  return this.store.enqueue(user.id,this.auth.role+'_account_mail',requestId,{envelope},{client});
 }
 async requestReset(input,address='local',language='en'){
  await this.configured();const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
  if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fail('Enter your registered email.');
  await this.auth.limit('recovery:'+address,'recovery:'+email);
  const user=(await this.store.pool.query("SELECT * FROM agentibe_users WHERE role=$2 AND email=$1 AND (role<>'buyer' OR google_sub IS NULL)",[email,this.auth.role])).rows[0];if(!user)return {message:this.auth.role==='buyer'?'If this email has an account, a password reset link will be sent. Check your inbox.':generic.message};
  await this.store.transaction(async client=>{const reset=await this.auth.createPasswordReset(user.id,{client});await this.schedule(client,{id:user.id,email:reset.email},'password_reset',reset.token,{language});});
  return {message:this.auth.role==='buyer'?'If this email has an account, a password reset link will be sent. Check your inbox.':generic.message};
 }
 async requestVerification(userId,address='local',language='en'){
  if(this.auth.role!=='supplier')throw fail('Company verification is for suppliers.',403);
  await this.configured();const initial=await this.auth.user(userId);if(!initial)throw fail('Supplier account not found.',404);
  await this.auth.limit('verify-email:'+address,'verify-email:'+initial.email);
  return this.store.transaction(async client=>{
   const user=await this.auth.user(userId,{client,lock:true});if(user.email_verified)return {verified:true,message:'Your company inbox is already verified.'};
   await client.query('UPDATE agentibe_supplier_email_tokens SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL',[user.id]);
   const token=randomBytes(32).toString('hex');await client.query("INSERT INTO agentibe_supplier_email_tokens(token_hash,user_id,email,expires_at) VALUES($1,$2,$3,clock_timestamp()+interval '30 minutes')",[hash(token),user.id,user.email]);
   await this.schedule(client,user,'verify_email',token,{language});return {verified:false,queued:true,message:'A verification link has been queued for your company inbox.'};
  });
 }
 async verificationStatus(userId){const user=await this.auth.user(userId);if(!user)throw fail('Supplier account not found.',404);return {email:user.email,verified:user.email_verified===true};}
 async verify(input){
  if(this.auth.role!=='supplier')throw fail('Company verification is for suppliers.',403);
  if(input?.confirm!==true||!tokenValid(input.token))throw fail('Confirm a valid company-email verification link.');
  const tokenHash=hash(input.token),initial=(await this.store.pool.query('SELECT user_id FROM agentibe_supplier_email_tokens WHERE token_hash=$1',[tokenHash])).rows[0];if(!initial)throw fail('Verification link is invalid or expired.');
  return this.store.transaction(async client=>{
   const user=await this.auth.user(initial.user_id,{client,lock:true});
   const row=(await client.query('SELECT * FROM agentibe_supplier_email_tokens WHERE token_hash=$1 AND used_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE',[tokenHash])).rows[0];
   if(!user||!row||row.user_id!==user.id||row.email!==user.email)throw fail('Verification link is invalid or expired.');
   await client.query("UPDATE agentibe_users SET email_verified=true WHERE id=$1 AND role='supplier'",[user.id]);
   await client.query('UPDATE agentibe_supplier_email_tokens SET used_at=clock_timestamp() WHERE user_id=$1 AND used_at IS NULL',[user.id]);
   await this.store.enqueue(user.id,'connection_auto_activate','email-verified:'+tokenHash,{},{client});
   return {verified:true,message:'Your company email is verified. Eligible website connections activate automatically.'};
  });
 }
 async validMail(userId,input){
  if(!tokenValid(input.token)||!['verify_email','password_reset','account_deletion','supplier_mfa_code'].includes(input.kind))return false;
  if(input.kind==='supplier_mfa_code')return !!this.secondFactor&&await this.secondFactor.validEmailMail(userId,input);
  if(input.kind==='account_deletion'){const user=await this.auth.user(userId);if(!user||user.email!==input.email)return false;const row=(await this.store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='account_deletion_token' AND tenant_id=$1 AND id=$2 AND (data->>'expiresAt')::timestamptz>clock_timestamp()",[userId,hash(input.token)])).rows[0];return !!row&&row.data.role===this.auth.role&&row.data.emailHash===hash(user.email)&&row.data.saltHash===hash(user.salt);}
  const params=[hash(input.token),userId,input.email];
  if(input.kind==='verify_email')return !!(await this.store.pool.query("SELECT 1 FROM agentibe_supplier_email_tokens t JOIN agentibe_users u ON u.id=t.user_id WHERE t.token_hash=$1 AND t.user_id=$2 AND t.email=$3 AND u.email=t.email AND u.role='supplier' AND NOT u.email_verified AND t.used_at IS NULL AND t.expires_at>clock_timestamp()",params)).rowCount;
  return !!(await this.store.pool.query("SELECT 1 FROM agentibe_password_resets t JOIN agentibe_users u ON u.id=t.user_id WHERE t.token_hash=$1 AND t.user_id=$2 AND u.email=$3 AND u.role=$4 AND u.salt=t.issued_salt AND t.used_at IS NULL AND t.expires_at>clock_timestamp()",[...params,this.auth.role])).rowCount;
 }
 handler(){return async(payload,context)=>{
  await this.configured();const input=this.open(context.tenantId,context.requestId,payload.envelope);let status='suppressed';
  if(await this.validMail(context.tenantId,input)){
   if(context.signal.aborted)throw Error('mail_cancelled');
   if(input.kind==='supplier_mfa_code'){await this.sender.send({to:input.email,language:accountLanguage(input.language),...securityCodeMail(input.code,input.language)},{idempotencyKey:context.id,signal:context.signal});return context.commit(async(client,job)=>{await this.store.put('account_mail_delivery',context.tenantId,job.id,{status:'sent',kind:input.kind,at:new Date().toISOString()},{client});return {status:'sent'};});}
   const path=input.kind==='account_deletion'?'/'+this.auth.role+'/delete-account':input.kind==='password_reset'?'/'+this.auth.role+'/reset-password':'/supplier/verify-email',url=this.origin+path+(accountLanguage(input.language)==='ar'?'?lang=ar':'')+'#token='+input.token;
   const id=input.kind==='account_deletion'?'account_deletion':input.kind==='password_reset'?'password_reset':'email_verification',saved=this.configuration?await this.configuration.read('template:'+id):null,general=this.configuration?(await this.configuration.read('general')).data:null,template=(accountLanguage(input.language)==='ar'?arabicAccountTemplates[id]:saved?.data)||emailTemplateDefaults[id]||{subject:'Confirm deletion of your Agentibe account',body:'You requested account deletion. Open {{action_url}} and type DELETE to confirm. This link expires in {{expires_minutes}} minutes. Your account remains active unless you confirm. Necessary transaction and audit records are retained under the published policy. If you did not request this, do not open the link.'},values={brand_name:general?.brandName||'Agentibe',action_url:url,expires_minutes:'30',support_email:general?.supportEmail||'support@agentibe.com'},render=value=>value.replace(/{{\s*([a-z_]+)\s*}}/g,(_,key)=>values[key]||'');
   let body=render(template.body);if(!body.includes(url))body+='\n\nSecure link (expires in 30 minutes): '+url;
   await this.sender.send({to:input.email,language:accountLanguage(input.language),subject:render(template.subject).replace(/[\r\n]/g,' ').slice(0,200),text:body},{idempotencyKey:context.id,signal:context.signal});status='sent';
  }
  return context.commit(async(client,job)=>{await this.store.put('account_mail_delivery',context.tenantId,job.id,{status,kind:input.kind,at:new Date().toISOString()},{client});return {status};});
 };}
}
