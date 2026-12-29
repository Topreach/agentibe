import {randomBytes,randomInt,randomUUID,createHash,timingSafeEqual} from 'node:crypto';
import {TOTP,Secret} from 'otpauth';
import QRCode from 'qrcode';
import {SharedAdminAuth} from './admin-auth.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const generation=user=>hash(JSON.stringify([user.id,user.email,user.salt,user.password_hash]));
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const tokenId=token=>{if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw fail('Verification expired. Sign in again.',401);return hash(token);};
const normalized=value=>typeof value==='string'?value.trim().toUpperCase().replace(/[- ]/g,''):'';

/** Supplier MFA shares the established encrypted vault and OTP libraries. */
export class SharedSupplierMfa{
 constructor({auth,keyRing,mail}){
  if(auth?.role!=='supplier')throw Error('Supplier authentication is required.');
  Object.assign(this,{auth,store:auth.store,mail});this.vault=new SharedAdminAuth({store:this.store,keyRing});auth.secondFactor=this;
  if(mail)mail.secondFactor=this;
 }
 async now(client=this.store.pool){return (await client.query('SELECT clock_timestamp() AS now')).rows[0].now.getTime();}
 async factor(userId,client=this.store.pool,lock=false){return (await client.query("SELECT revision,data FROM agentibe_shared_documents WHERE domain='supplier_second_factor' AND tenant_id=$1 AND id='current'"+(lock?' FOR UPDATE':''),[userId])).rows[0]||null;}
 async writeFactor(userId,data,client){const row=await this.factor(userId,client);return this.store.put('supplier_second_factor',userId,'current',data,{client,revision:row?.revision||'0'});}
 async audit(userId,action,method,client){await this.store.put('supplier_security_audit',userId,randomUUID(),{action,method,at:new Date(await this.now(client)).toISOString()},{client});}
 seal(id,value){return this.vault.seal('supplier-mfa:'+id,value);}
 open(id,value){try{return this.vault.open('supplier-mfa:'+id,value);}catch{throw fail('Supplier security settings are temporarily unavailable.',503);}}
 totp(user,secret){return new TOTP({issuer:'Agentibe Supplier',label:user.email,algorithm:'SHA1',digits:6,period:30,secret:Secret.fromBase32(secret)});}
 recovery(){const codes=Array.from({length:10},()=>randomBytes(16).toString('hex').toUpperCase());return {codes:codes.map(code=>code.match(/.{8}/g).join('-')),hashes:codes.map(hash)};}
 async emailReady(){try{await this.mail.configured();return true;}catch{return false;}}
 async status(user){const row=await this.factor(user.id),value=row?.data;return {enabled:value?.enabled===true,method:value?.enabled?value.method:null,recoveryCodesRemaining:value?.enabled?value.recovery?.length||0:0,emailAvailable:user.email_verified===true&&await this.emailReady(),emailVerified:user.email_verified===true};}
 async session(client,user,raw){if(typeof raw!=='string'||!/^[a-f0-9]{64}$/.test(raw)||!(await client.query('SELECT 1 FROM agentibe_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()',[user.id,hash(raw)])).rowCount)throw fail('Sign in again before changing security settings.',401);}
 async pending(id,client=this.store.pool,lock=false){return (await client.query("SELECT revision,data FROM agentibe_shared_documents WHERE domain='supplier_mfa_challenge' AND tenant_id='supplier' AND id=$1"+(lock?' FOR UPDATE':''),[id])).rows[0]||null;}
 async putPending(id,data,client){const row=await this.pending(id,client);return this.store.put('supplier_mfa_challenge','supplier',id,data,{client,revision:row?.revision||'0'});}
 async clearPending(userId,client){
  await client.query("DELETE FROM agentibe_shared_documents c USING agentibe_shared_documents o WHERE o.domain='supplier_mfa_owner' AND o.tenant_id=$1 AND c.domain='supplier_mfa_challenge' AND c.tenant_id='supplier' AND c.id=o.id",[userId]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain='supplier_mfa_owner' AND tenant_id=$1",[userId]);
 }
 async createPending(user,purpose,method,factor,client,{sessionHash=null}={}){
  const token=randomBytes(32).toString('hex'),id=hash(token),now=await this.now(client),secret=method==='totp'?new Secret({size:20}).base32:String(randomInt(0,1000000)).padStart(6,'0');
  const data={userId:user.id,purpose,method,generation:generation(user),factorVersion:factor?.version||null,createdAt:now,expiresAt:now+300000,attempts:0,resends:0,sessionHash,secret:this.seal('challenge:'+id,{secret}),emailQueued:false};
  if(method==='email'&&await this.emailReady()){await this.mail.schedule(client,user,'supplier_mfa_code',token,{code:secret});data.emailQueued=true;}
  await this.putPending(id,data,client);await this.store.put('supplier_mfa_owner',user.id,id,{},{client});
  return {token,id,data,secret};
 }
 async afterPassword(user,client){
  const factor=(await this.factor(user.id,client,true))?.data;if(!factor?.enabled)return this.auth.issueLocked(user,client);
  const pending=await this.createPending(user,'login',factor.method,factor,client);
  return {requiresTwoFactor:true,method:factor.method,challengeToken:pending.token,expiresIn:300,emailQueued:pending.data.emailQueued};
 }
 async inspect(token){
  const row=await this.pending(tokenId(token)),data=row?.data,now=await this.now();
  if(!data||data.purpose!=='login'||!Number.isSafeInteger(data.expiresAt)||data.expiresAt<=now||!Number.isSafeInteger(data.attempts)||data.attempts>=5)throw fail('Verification expired. Sign in again.',401);
  const user=await this.auth.user(data.userId),factor=(await this.factor(data.userId))?.data;
  if(!user||generation(user)!==data.generation||!factor?.enabled||factor.version!==data.factorVersion)throw fail('Sign-in changed. Start again.',401);
  return {method:data.method,emailQueued:data.emailQueued,expiresIn:Math.max(0,Math.floor((data.expiresAt-now)/1000))};
 }
 async cancel(token){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return {cancelled:true};const id=hash(token);
  await this.store.transaction(async client=>{const row=await this.pending(id,client,true);if(row){await client.query("DELETE FROM agentibe_shared_documents WHERE domain='supplier_mfa_owner' AND tenant_id=$1 AND id=$2",[row.data.userId,id]);await client.query("DELETE FROM agentibe_shared_documents WHERE domain='supplier_mfa_challenge' AND tenant_id='supplier' AND id=$1",[id]);}});return {cancelled:true};
 }
 proof(user,factor,code,now,{secret=null,allowRecovery=true}={}){
  const value=normalized(code);
  if(/^\d{6}$/.test(value)&&factor.method==='totp'){
   const key=secret||this.open('factor:'+user.id+':'+factor.version,factor.secret).secret,delta=this.totp(user,key).validate({token:value,timestamp:now,window:1});
   if(delta===null||!Number.isSafeInteger(factor.lastCounter))return null;const counter=Math.floor(now/30000)+delta;if(counter<=factor.lastCounter)return null;factor.lastCounter=counter;return {recoveryUsed:false};
  }
  if(allowRecovery&&/^[A-F0-9]{32}$/.test(value)){const index=factor.recovery?.indexOf(hash(value))??-1;if(index>=0){factor.recovery.splice(index,1);return {recoveryUsed:true};}}
  return null;
 }
 emailProof(id,data,code){const value=normalized(code);if(!/^\d{6}$/.test(value))return false;const expected=this.open('challenge:'+id,data.secret).secret;return typeof expected==='string'&&expected.length===6&&timingSafeEqual(Buffer.from(expected),Buffer.from(value));}
 async begin(user,rawSession,{password,method},address='local'){
  if(!['totp','email'].includes(method))throw fail('Choose an authenticator app or verified email.');
  await this.auth.limit('mfa-settings:'+address,'mfa-settings:'+user.id);const checked=await this.auth.confirmPassword(user.id,password);
  if(method==='email'&&(!checked.email_verified||!await this.emailReady()))throw fail('Verify your company email and configure delivery before enabling email codes.',409);
  return this.store.transaction(async client=>{
   const current=await this.auth.user(user.id,{client,lock:true});if(!current||generation(current)!==generation(checked))throw fail('Account changed. Sign in again.',401);await this.session(client,current,rawSession);
   const factor=(await this.factor(user.id,client,true))?.data;if(factor?.enabled)throw fail('Disable your current second factor before choosing another method.',409);
   await this.clearPending(user.id,client);const pending=await this.createPending(current,'enroll',method,factor,client,{sessionHash:hash(rawSession)});
   if(method==='email'&&!pending.data.emailQueued)throw fail('Email delivery is unavailable. Try again later.',503);
   const setup={enrollmentToken:pending.token,method,expiresIn:300};
   if(method==='totp'){const uri=this.totp(current,pending.secret).toString();Object.assign(setup,{secret:pending.secret,uri,qr:await QRCode.toDataURL(uri,{width:224,margin:1})});}
   return setup;
  });
 }
 async lockedPending(token,purpose,client,{userId=null,session=null}={}){
  const id=tokenId(token),initial=await this.pending(id,client);if(!initial||initial.data.purpose!==purpose||userId&&initial.data.userId!==userId)throw fail('Verification expired. Start again.',401);
  const user=await this.auth.user(initial.data.userId,{client,lock:true}),factor=(await this.factor(initial.data.userId,client,true))?.data,row=await this.pending(id,client,true),now=await this.now(client),data=row?.data;
  if(!user||!data||data.purpose!==purpose||data.generation!==generation(user)||!Number.isSafeInteger(data.expiresAt)||data.expiresAt<=now||!Number.isSafeInteger(data.attempts)||data.attempts>=5||data.factorVersion!==(factor?.version||null))throw fail('Verification expired or account settings changed. Start again.',401);
  if(purpose==='login'&&(!factor?.enabled||factor.method!==data.method))throw fail('Sign-in changed. Start again.',401);
  if(purpose==='enroll'||purpose==='manage'){await this.session(client,user,session);if(data.sessionHash!==hash(session)||(purpose==='enroll'&&factor?.enabled)||(purpose==='manage'&&!factor?.enabled))throw fail('Security setup changed. Start again.',401);}
  return {id,user,factor,data,now};
 }
 async reject(id,data,client){await this.putPending(id,{...data,attempts:data.attempts+1},client);await this.audit(data.userId,'factor_rejected',data.method,client);return null;}
 async consume(id,userId,client){await client.query("DELETE FROM agentibe_shared_documents WHERE domain='supplier_mfa_challenge' AND tenant_id='supplier' AND id=$1",[id]);await client.query("DELETE FROM agentibe_shared_documents WHERE domain='supplier_mfa_owner' AND tenant_id=$1 AND id=$2",[userId,id]);}
 async enable(user,rawSession,{enrollmentToken,code},address='local'){
  await this.auth.limit('mfa-enable:'+address,'mfa-enable:'+user.id);
  const result=await this.store.transaction(async client=>{
   const state=await this.lockedPending(enrollmentToken,'enroll',client,{userId:user.id,session:rawSession}),factor={enabled:true,method:state.data.method,version:randomUUID(),lastCounter:-1,recovery:[],enabledAt:new Date(state.now).toISOString()};
   const secret=this.open('challenge:'+state.id,state.data.secret).secret;
   const valid=factor.method==='email'?this.emailProof(state.id,state.data,code):this.proof(state.user,factor,code,state.now,{secret,allowRecovery:false});if(!valid)return this.reject(state.id,state.data,client);
   const recovery=this.recovery();factor.recovery=recovery.hashes;if(factor.method==='totp')factor.secret=this.seal('factor:'+user.id+':'+factor.version,{secret});
   await this.writeFactor(user.id,factor,client);await this.clearPending(user.id,client);await this.revokeSessions(user.id,client);await this.audit(user.id,'two_factor_enabled',factor.method,client);
   const account=await this.auth.issueLocked(state.user,client,{secondFactorVerified:true});return {...account,enabled:true,method:factor.method,recoveryCodes:recovery.codes};
  });if(!result)throw fail('Code is invalid or already used. Enter a fresh code.',401);return result;
 }
 async complete(token,code,address='local'){
  const id=tokenId(token),initial=await this.pending(id);if(!initial)throw fail('Verification expired. Sign in again.',401);
  await this.auth.limit('mfa-login:'+address,'mfa-login:'+initial.data.userId);
  const result=await this.store.transaction(async client=>{
   const state=await this.lockedPending(token,'login',client);let proof=this.proof(state.user,state.factor,code,state.now);
   if(!proof&&state.factor.method==='email'&&this.emailProof(id,state.data,code))proof={recoveryUsed:false};
   if(!proof)return this.reject(id,state.data,client);
   await this.writeFactor(state.user.id,state.factor,client);await this.consume(id,state.user.id,client);await this.audit(state.user.id,proof.recoveryUsed?'recovery_code_used':'two_factor_verified',state.factor.method,client);
   return {...await this.auth.issueLocked(state.user,client,{secondFactorVerified:true}),...proof};
  });if(!result)throw fail('Code is invalid or already used. Enter a fresh code or saved recovery code.',401);return result;
 }
 async resend(token,address='local'){
  const initial=await this.pending(tokenId(token));if(!initial)throw fail('Verification expired. Sign in again.',401);await this.auth.limit('mfa-resend:'+address,'mfa-resend:'+initial.data.userId);await this.mail.configured();
  return this.store.transaction(async client=>{
   const state=await this.lockedPending(token,'login',client);if(state.data.method!=='email'||state.data.resends>=3)throw fail('Start sign-in again to request another code.',429);
   const previous=this.open('challenge:'+state.id,state.data.secret).secret;let code;do{code=String(randomInt(0,1000000)).padStart(6,'0');}while(code===previous);await this.putPending(state.id,{...state.data,secret:this.seal('challenge:'+state.id,{secret:code}),resends:state.data.resends+1,emailQueued:true},client);await this.mail.schedule(client,state.user,'supplier_mfa_code',token,{code});return {queued:true,message:'A fresh code has been queued. Only the latest code works; the original expiry still applies.'};
  });
 }
 async revokeSessions(userId,client){
  await client.query('DELETE FROM agentibe_sessions WHERE user_id=$1',[userId]);await client.query('DELETE FROM agentibe_mobile_authorizations WHERE user_id=$1',[userId]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain='account_deletion_token' AND tenant_id=$1",[userId]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain='connector_cli' AND tenant_id='system' AND data->>'userId'=$1",[userId]);
 }
 async beginManage(user,rawSession,{password,change},address='local'){
  if(!['disable','rotate_recovery'].includes(change))throw fail('Choose a security action.');await this.auth.limit('mfa-management-mail:'+address,'mfa-management-mail:'+user.id);const checked=await this.auth.confirmPassword(user.id,password);await this.mail.configured();
  return this.store.transaction(async client=>{
   const current=await this.auth.user(user.id,{client,lock:true});if(!current||generation(current)!==generation(checked)||!current.email_verified)throw fail('Account changed. Sign in again.',401);await this.session(client,current,rawSession);
   const factor=(await this.factor(user.id,client,true))?.data;if(!factor?.enabled||factor.method!=='email')throw fail('Use your configured authenticator or recovery code.',409);
   const pending=await this.createPending(current,'manage','email',factor,client,{sessionHash:hash(rawSession)});if(!pending.data.emailQueued)throw fail('Email delivery is unavailable. Use a saved recovery code.',503);await this.putPending(pending.id,{...pending.data,managementAction:change},client);return {managementToken:pending.token,queued:true,expiresIn:300};
  });
 }
 async manage(user,rawSession,{action,password,code,managementToken},address='local'){
  if(!['disable','rotate_recovery'].includes(action))throw fail('Choose a security action.');await this.auth.limit('mfa-settings:'+address,'mfa-settings:'+user.id);const checked=await this.auth.confirmPassword(user.id,password);
  const result=await this.store.transaction(async client=>{
   const current=await this.auth.user(user.id,{client,lock:true});if(!current||generation(current)!==generation(checked))throw fail('Account changed. Sign in again.',401);await this.session(client,current,rawSession);
   const factor=(await this.factor(user.id,client,true))?.data;if(!factor?.enabled)throw fail('Two-factor authentication is not enabled.',409);
   let proof=this.proof(current,factor,code,await this.now(client));
   if(!proof&&factor.method==='email'&&managementToken){const pending=await this.lockedPending(managementToken,'manage',client,{userId:user.id,session:rawSession});if(pending.data.managementAction!==action)throw fail('Security action changed. Request a fresh code.',409);if(!this.emailProof(pending.id,pending.data,code))return this.reject(pending.id,pending.data,client);proof={recoveryUsed:false};}
   if(!proof)return null;
   let codes;
   if(action==='disable'){await this.writeFactor(user.id,{enabled:false,method:null,version:randomUUID(),recovery:[],lastCounter:-1},client);}
   else{const recovery=this.recovery();codes=recovery.codes;const oldVersion=factor.version;factor.version=randomUUID();factor.recovery=recovery.hashes;if(factor.method==='totp'){const secret=this.open('factor:'+user.id+':'+oldVersion,factor.secret);factor.secret=this.seal('factor:'+user.id+':'+factor.version,secret);}await this.writeFactor(user.id,factor,client);}
   await this.clearPending(user.id,client);await this.revokeSessions(user.id,client);await this.audit(user.id,action==='disable'?'two_factor_disabled':'recovery_codes_rotated',factor.method,client);
   return {...await this.auth.issueLocked(current,client,{secondFactorVerified:action!=='disable'}),enabled:action!=='disable',...(codes?{recoveryCodes:codes}:{})};
  });if(!result)throw fail('Enter a fresh authenticator code or an unused recovery code.',401);return result;
 }
 async validEmailMail(userId,input){
  const row=await this.pending(tokenId(input.token)),data=row?.data,user=await this.auth.user(userId);if(!user||!user.email_verified||user.email!==input.email||!data||data.userId!==userId||data.method!=='email'||data.generation!==generation(user)||data.expiresAt<=await this.now()||data.attempts>=5||!this.emailProof(hash(input.token),data,input.code))return false;
  if(data.sessionHash&&!(await this.store.pool.query('SELECT 1 FROM agentibe_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()',[userId,data.sessionHash])).rowCount)return false;
  const factor=(await this.factor(userId))?.data;return ['enroll','login','manage'].includes(data.purpose)&&data.factorVersion===(factor?.version||null)&&(data.purpose==='enroll'?!factor?.enabled:factor?.enabled&&factor.method==='email');
 }
}
