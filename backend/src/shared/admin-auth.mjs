import {randomBytes,createHash,createCipheriv,createDecipheriv,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {TOTP,Secret} from 'otpauth';
import QRCode from 'qrcode';
import {adminRoles} from '../admin-auth.mjs';
import {SharedAdmission} from './admission.mjs';
const derive=promisify(scrypt),options={N:131072,r:8,p:1,maxmem:160*1024*1024};
const hash=v=>createHash('sha256').update(v).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const tokenId=token=>{if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))throw fail('Admin session expired. Sign in again.',401);return hash(token);};
const emailOf=value=>{const email=typeof value==='string'?value.trim().toLowerCase():'';if(email.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw fail('Enter a valid administrator email.');return email;};
const passwordOf=value=>{if(typeof value!=='string'||value.length<15||value.length>128)throw fail('Use 15–128 characters for the administrator password.');return value;};
export class SharedAdminAuth {
 constructor({store,keyRing,idleMs=1800000,sessionMs=28800000}){
  if(!Number.isInteger(idleMs)||idleMs<60000||idleMs>1800000||!Number.isInteger(sessionMs)||sessionMs<60000||sessionMs>28800000)throw Error('Valid admin session limits required.');
  Object.assign(this,{store,idleMs,sessionMs});this.admission=new SharedAdmission({store});this.keys=new Map();this.kid=keyRing?.current;
  for(const [kid,key] of Object.entries(keyRing?.keys||{})){if(! /^[-a-zA-Z0-9_]{1,40}$/.test(kid)||!Buffer.isBuffer(key)||key.length!==32)throw Error('Valid admin encryption keys required.');this.keys.set(kid,Buffer.from(key));}
  if(!this.keys.has(this.kid))throw Error('Current admin encryption key unavailable.');
 }
 async now(client=this.store.pool){return (await client.query('SELECT clock_timestamp() AS now')).rows[0].now.getTime();}
 async row(domain,id,client=this.store.pool,lock=false){return (await client.query("SELECT id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id='admin' AND id=$2"+(lock?' FOR UPDATE':''),[domain,id])).rows[0]||null;}
 async put(domain,id,data,client,revision='0'){return this.store.put(domain,'admin',id,data,{client,revision});}
 seal(id,input){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',this.keys.get(this.kid),iv);cipher.setAAD(Buffer.from(JSON.stringify(['shared-admin/1',id,this.kid])));const value=Buffer.concat([cipher.update(JSON.stringify(input),'utf8'),cipher.final()]);return {kid:this.kid,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),cipher:value.toString('hex')};}
 open(id,input){try{if(!this.keys.has(input.kid)||! /^[a-f0-9]{24}$/.test(input.iv)||! /^[a-f0-9]{32}$/.test(input.tag)||! /^(?:[a-f0-9]{2}){1,32768}$/.test(input.cipher))throw Error();const d=createDecipheriv('aes-256-gcm',this.keys.get(input.kid),Buffer.from(input.iv,'hex'));d.setAAD(Buffer.from(JSON.stringify(['shared-admin/1',id,input.kid])));d.setAuthTag(Buffer.from(input.tag,'hex'));return JSON.parse(Buffer.concat([d.update(Buffer.from(input.cipher,'hex')),d.final()]).toString('utf8'));}catch{throw fail('Private administrator vault data is unavailable.',503);}}
 publicUser(user){return user?{id:user.id,email:user.email,operatorRole:user.operatorRole,permissions:adminRoles[user.operatorRole],googleSignIn:false,readOnly:user.operatorRole==='auditor',...(this.availableSections?{availableSections:this.availableSections.filter(section=>(adminRoles[user.operatorRole]?.includes(section)||section==='rates'&&adminRoles[user.operatorRole]?.includes('finance')||section==='leads'&&adminRoles[user.operatorRole]?.includes('support')))}:{})}:null;}
 async audit(client,actor,action,target=actor){await this.put('admin_audit',randomBytes(16).toString('hex'),{actorId:actor,action,target,at:new Date(await this.now(client)).toISOString()},client);}
 async limited(scope,max=10){const id=hash('shared-admin:'+scope),row=(await this.store.pool.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '15 minutes') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '15 minutes' ELSE agentibe_auth_limits.until_at END RETURNING count",[id])).rows[0];if(row.count>max)throw fail('Too many administrator authentication attempts. Please retry later.',429);}
 async passwordWork(operation){const lease=await this.admission.acquire('admin-password-work',2,{leaseMs:30000});if(!lease)throw fail('Administrator authentication is busy. Retry shortly.',429);try{return await operation();}finally{await this.admission.release(lease);}}
 // Trusted provisioning only. There is intentionally no public registration method.
 async create(email,password,operatorRole='operations'){
  email=emailOf(email);passwordOf(password);if(!Object.hasOwn(adminRoles,operatorRole))throw fail('Choose a supported operator role.');
  const id='operator-'+hash(email),salt=randomBytes(16).toString('hex'),value=await this.passwordWork(()=>derive(password,salt,64,options));
  return this.store.transaction(async client=>{
   await client.query("SELECT pg_advisory_xact_lock(hashtext('shared-admin-provision'))");
   if(await this.row('admin_identity',id,client))throw fail('Administrator already exists.',409);
   const first=!(await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='admin_identity' AND tenant_id='admin' LIMIT 1")).rowCount;
   const user={id,email,salt,passwordHash:value.toString('hex'),operatorRole:first?'owner':operatorRole,active:true,version:1,mfa:null,lastCounter:-1,recovery:[]};
   await this.put('admin_identity',id,user,client);await this.audit(client,id,'operator_provisioned');return this.publicUser(user);
  });
 }
 async checkPassword(email,password,address='local'){
  email=emailOf(email);if(typeof password!=='string'||password.length>128)throw fail('Email or password is incorrect.',401);
  await this.limited('address:'+address,200);await this.limited('password:'+email);
  const row=await this.row('admin_identity','operator-'+hash(email)),user=row?.data;
  const value=await this.passwordWork(()=>derive(password,user?.salt||'nonexistent-admin',64,options)),stored=Buffer.from(user?.passwordHash||'','hex');
  if(!user?.active||stored.length!==value.length||!timingSafeEqual(value,stored))throw fail('Email or password is incorrect.',401);return user;
 }
 async login(input,address='local'){
  if(!input||Object.keys(input).some(k=>!['email','password'].includes(k)))throw fail('Invalid administrator sign-in request.');
  const user=await this.checkPassword(input.email,input.password,address),token=randomBytes(32).toString('hex'),id=tokenId(token);
  return this.store.transaction(async client=>{
   const current=(await this.row('admin_identity',user.id,client,true))?.data;if(!current?.active||current.version!==user.version||current.passwordHash!==user.passwordHash)throw fail('Sign-in changed. Please try again.',401);
   const purpose=current.mfa?'verify':'enroll';await this.put('admin_challenge',id,{operatorId:user.id,version:current.version,purpose,expiresAt:await this.now(client)+300000,attempts:0,...(purpose==='enroll'?{secret:this.seal('challenge:'+id,{secret:new Secret({size:20}).base32})}:{})},client);
   await this.audit(client,user.id,'password_verified');return {next:purpose,challengeToken:token};
  });
 }
 async challenge(token){const row=await this.row('admin_challenge',tokenId(token));if(!row||!Number.isSafeInteger(row.data.expiresAt)||!Number.isSafeInteger(row.data.attempts)||row.data.expiresAt<=await this.now()||row.data.attempts>=5)throw fail('Verification expired. Sign in again.',401);const user=(await this.row('admin_identity',row.data.operatorId))?.data;if(!user?.active||user.version!==row.data.version)throw fail('Verification expired. Sign in again.',401);return {row,user};}
 totp(user,secret){return new TOTP({issuer:'Agentibe Admin',label:user.email,algorithm:'SHA1',digits:6,period:30,secret:Secret.fromBase32(secret)});}
 async enrollment(token){await this.limited('challenge-read:'+tokenId(token),60);const {row,user}=await this.challenge(token);if(row.data.purpose!=='enroll')return {next:'verify'};const secret=this.open('challenge:'+row.id,row.data.secret).secret;return {next:'enroll',secret,qr:await QRCode.toDataURL(this.totp(user,secret).toString(),{width:224,margin:1})};}
 factor(user,code,now,secret=null,allowRecovery=true){
  const value=typeof code==='string'?code.trim().toUpperCase().replace(/[- ]/g,''):'';
  if(/^\d{6}$/.test(value)){
   const key=secret||this.open('factor:'+user.id,user.mfa).secret,delta=this.totp(user,key).validate({token:value,timestamp:now,window:1});
   if(delta===null||!Number.isSafeInteger(user.lastCounter))return null;const counter=Math.floor(now/30000)+delta;if(counter<=user.lastCounter)return null;user.lastCounter=counter;return {recoveryUsed:false};
  }
  if(allowRecovery&&/^[A-F0-9]{32}$/.test(value)){const digest=hash(value),index=user.recovery.indexOf(digest);if(index>=0){user.recovery.splice(index,1);return {recoveryUsed:true};}}return null;
 }
 recovery(user){const codes=Array.from({length:10},()=>randomBytes(16).toString('hex').toUpperCase());user.recovery=codes.map(hash);return codes.map(code=>code.match(/.{8}/g).join('-'));}
 async issue(client,user,now){const token=randomBytes(32).toString('hex');await this.put('admin_session',tokenId(token),{operatorId:user.id,version:user.version,expiresAt:now+this.sessionMs,lastSeen:now,verifiedAt:now},client);await this.store.put('admin_session_owner',user.id,tokenId(token),{},{client});return {token,user:this.publicUser(user)};}
 async complete(token,code,purpose){
  const id=tokenId(token);await this.limited('challenge:'+id,10);
  const result=await this.store.transaction(async client=>{
   const row=await this.row('admin_challenge',id,client,true),now=await this.now(client);
   if(!row||!Number.isSafeInteger(row.data.expiresAt)||!Number.isSafeInteger(row.data.attempts)||row.data.expiresAt<=now||row.data.attempts>=5||row.data.purpose!==purpose)throw fail('Verification expired. Sign in again.',401);
   const identity=await this.row('admin_identity',row.data.operatorId,client,true),user=identity?.data;
   if(!user?.active||user.version!==row.data.version)throw fail('Verification expired. Sign in again.',401);
   const secret=purpose==='enroll'?this.open('challenge:'+id,row.data.secret).secret:null,factorUser=row.data.replace===true?{...user,lastCounter:-1}:user,proof=this.factor(factorUser,code,now,secret,purpose!=='enroll');
   if(!proof){await this.put('admin_challenge',id,{...row.data,attempts:row.data.attempts+1},client,row.revision);await this.audit(client,user.id,'factor_rejected');return null;}
   let recoveryCodes;if(purpose==='enroll'){if(user.mfa&&row.data.replace!==true)throw fail('Authenticator changed. Sign in again.',409);user.lastCounter=factorUser.lastCounter;user.mfa=this.seal('factor:'+user.id,{secret});user.version++;recoveryCodes=this.recovery(user);}
   await this.put('admin_identity',user.id,user,client,identity.revision);await client.query("DELETE FROM agentibe_shared_documents WHERE domain='admin_challenge' AND tenant_id='admin' AND id=$1",[id]);
   const session=await this.issue(client,user,now);await this.audit(client,user.id,proof.recoveryUsed?'recovery_code_used':purpose==='enroll'?(row.data.replace===true?'authenticator_replaced':'authenticator_enabled'):'mfa_verified');return {...session,...proof,...(recoveryCodes?{recoveryCodes}:{})};
  });if(!result)throw fail('Code is invalid or already used. Enter a fresh code.',401);return result;
 }
 async session(token,{client=this.store.pool,lock=false,touch=false}={}){
  if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return null;
  const row=await this.row('admin_session',tokenId(token),client,lock),now=await this.now(client);if(!row||!['expiresAt','lastSeen','verifiedAt','version'].every(key=>Number.isSafeInteger(row.data[key]))||row.data.expiresAt<=now||row.data.lastSeen+this.idleMs<=now)return null;
  const identity=await this.row('admin_identity',row.data.operatorId,client),user=identity?.data;
  if(!user?.active||!user.mfa||!Object.hasOwn(adminRoles,user.operatorRole)||user.version!==row.data.version)return null;
  if(touch)await this.put('admin_session',row.id,{...row.data,lastSeen:now},client,row.revision);return {...user,session:row};
 }
 async logout(token){if(typeof token!=='string'||! /^[a-f0-9]{64}$/.test(token))return {ok:true};return this.store.transaction(async client=>{const row=await this.row('admin_session',tokenId(token),client,true);if(row){await client.query("DELETE FROM agentibe_shared_documents WHERE domain='admin_session_owner' AND tenant_id=$1 AND id=$2",[row.data.operatorId,row.id]);await client.query("DELETE FROM agentibe_shared_documents WHERE domain='admin_session' AND tenant_id='admin' AND id=$1",[row.id]);}return {ok:true};});}
 async cancel(token){if(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token))await this.store.pool.query("DELETE FROM agentibe_shared_documents WHERE domain='admin_challenge' AND tenant_id='admin' AND id=$1",[tokenId(token)]);return {ok:true};}
 async recent(token){const user=await this.session(token);if(!user)throw fail('Private admin sign-in required.',401);if(user.session.data.verifiedAt<await this.now()-300000)throw fail('Confirm your password and authenticator before this change.',428);return user;}
 async stepUp(token,password,code){
  const initial=await this.session(token);if(!initial)throw fail('Private admin sign-in required.',401);await this.checkPassword(initial.email,password,'stepup:'+initial.id);await this.limited('factor:'+initial.id);
  const result=await this.store.transaction(async client=>{
   const session=await this.session(token,{client,lock:true});if(!session)throw fail('Admin session expired.',401);
   const identity=await this.row('admin_identity',session.id,client,true),user=identity.data;if(user.passwordHash!==initial.passwordHash||user.version!==initial.version)throw fail('Administrator credentials changed.',401);
   const now=await this.now(client),proof=this.factor(user,code,now);if(!proof){await this.audit(client,user.id,'factor_rejected');return null;}
   await this.put('admin_identity',user.id,user,client,identity.revision);await this.put('admin_session',session.session.id,{...session.session.data,lastSeen:now,verifiedAt:now},client,session.session.revision);await this.audit(client,user.id,'stepup_verified');return this.publicUser(user);
  });if(!result)throw fail('Code is invalid or already used.',401);return result;
 }
 async configured(){return !!(await this.store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='admin_identity' AND tenant_id='admin' LIMIT 1")).rowCount;}
 async operators(token,options={}){const actor=await this.session(token);if(actor?.operatorRole!=='owner')throw fail('Owner permission required.',403);const page=await this.store.page('admin_identity','admin',options);return {...page,items:page.items.map(row=>({id:row.id,revision:row.revision,...this.publicUser(row.data),active:row.data.active,mfaEnabled:!!row.data.mfa}))};}
 async changeOperator(token,input){
  const actor=await this.recent(token);if(actor.operatorRole!=='owner')throw fail('Owner permission required.',403);
  if(!input||typeof input.id!=='string'||!Object.hasOwn(adminRoles,input.operatorRole)||typeof input.active!=='boolean'||!/^\d+$/.test(String(input.expectedRevision)))throw fail('Choose an operator, role, active status and current revision.');
  return this.store.transaction(async client=>{
   await client.query("SELECT pg_advisory_xact_lock(hashtext('shared-admin-operators'))");
   const current=await this.session(token,{client});if(current?.operatorRole!=='owner')throw fail('Owner permission changed.',403);
   const authority=await this.row('admin_identity',current.id,client,true);if(!authority?.data.active||authority.data.version!==current.version||authority.data.operatorRole!=='owner')throw fail('Owner permission changed.',403);if(current.session.data.verifiedAt<await this.now(client)-300000)throw fail('Confirm your password and authenticator before this change.',428);
   const row=await this.row('admin_identity',input.id,client,true);if(!row)throw fail('Operator not found.',404);if(String(row.revision)!==String(input.expectedRevision))throw fail('Operator changed. Reload before saving.',409);
   const user=row.data;if(user.active&&user.operatorRole==='owner'&&(!input.active||input.operatorRole!=='owner')){
    const count=(await client.query("SELECT count(*)::int AS n FROM agentibe_shared_documents WHERE domain='admin_identity' AND tenant_id='admin' AND data->>'operatorRole'='owner' AND data->>'active'='true'")).rows[0].n;if(count<=1)throw fail('At least one active owner must remain.',409);
   }
   if(user.active!==input.active||user.operatorRole!==input.operatorRole){user.active=input.active;user.operatorRole=input.operatorRole;user.version++;await this.put('admin_identity',row.id,user,client,row.revision);await this.audit(client,current.id,'operator_updated',row.id);}
   return {id:row.id,active:user.active,operatorRole:user.operatorRole};
  });
 }
 async startEnrollment(token,password,code){
  await this.stepUp(token,password,code);const challengeToken=randomBytes(32).toString('hex'),id=tokenId(challengeToken);
  return this.store.transaction(async client=>{const session=await this.session(token,{client});if(!session)throw fail('Admin session expired.',401);const identity=await this.row('admin_identity',session.id,client,true);if(identity.data.version!==session.version)throw fail('Administrator changed.',409);await this.put('admin_challenge',id,{operatorId:session.id,version:session.version,purpose:'enroll',replace:true,expiresAt:await this.now(client)+300000,attempts:0,secret:this.seal('challenge:'+id,{secret:new Secret({size:20}).base32})},client);await this.audit(client,session.id,'authenticator_replacement_started');return {next:'enroll',challengeToken};});
 }
 async rotateRecovery(token,password,code){await this.stepUp(token,password,code);return this.store.transaction(async client=>{const session=await this.session(token,{client});if(!session)throw fail('Admin session expired.',401);const row=await this.row('admin_identity',session.id,client,true);if(row.data.version!==session.version)throw fail('Administrator changed.',409);const recoveryCodes=this.recovery(row.data);await this.put('admin_identity',row.id,row.data,client,row.revision);await this.audit(client,row.id,'recovery_codes_rotated');return {recoveryCodes};});}
 async revokeOthers(token,password,code){await this.stepUp(token,password,code);return this.store.transaction(async client=>{const session=await this.session(token,{client,lock:true});if(!session)throw fail('Admin session expired.',401);const row=await this.row('admin_identity',session.id,client,true);if(row.data.version!==session.version)throw fail('Administrator changed.',409);row.data.version++;await this.put('admin_identity',row.id,row.data,client,row.revision);await this.put('admin_session',session.session.id,{...session.session.data,version:row.data.version},client,session.session.revision);await this.audit(client,row.id,'other_sessions_revoked');return {revoked:true};});}
 async changePassword(token,input){
  if(input?.password!==input.confirmPassword)throw fail('New passwords must match.');passwordOf(input.password);
  const actor=await this.stepUp(token,input.currentPassword,input.code),initial=await this.row('admin_identity',actor.id),salt=randomBytes(16).toString('hex'),value=await this.passwordWork(()=>derive(input.password,salt,64,options));
  return this.store.transaction(async client=>{const session=await this.session(token,{client}),row=await this.row('admin_identity',actor.id,client,true);if(!session||row.data.version!==initial.data.version||row.data.passwordHash!==initial.data.passwordHash)throw fail('Administrator credentials changed.',409);row.data.salt=salt;row.data.passwordHash=value.toString('hex');row.data.version++;await this.put('admin_identity',row.id,row.data,client,row.revision);await this.audit(client,row.id,'password_changed');return {changed:true,signedOut:true};});
 }
 async security(token){
  const user=await this.session(token);if(!user)throw fail('Private admin sign-in required.',401);const now=await this.now();
  const sessions=(await this.store.pool.query("SELECT s.id,s.data FROM agentibe_shared_documents d JOIN agentibe_shared_documents s ON s.domain='admin_session' AND s.tenant_id='admin' AND s.id=d.id WHERE d.domain='admin_session_owner' AND d.tenant_id=$1 AND (s.data->>'version')::bigint=$2 AND (s.data->>'expiresAt')::bigint>$3 AND (s.data->>'lastSeen')::bigint>$4 ORDER BY d.sequence DESC LIMIT 100",[user.id,user.version,now,now-this.idleMs])).rows;
  return {email:user.email,operatorRole:user.operatorRole,permissions:adminRoles[user.operatorRole],googleSignIn:false,publicRegistration:false,mfaImplemented:true,mfaRequired:true,mfaEnabled:true,recoveryImplemented:true,recoveryCodesImplemented:true,emailRecoveryImplemented:false,recoveryCodesRemaining:user.recovery.length,sessions:sessions.map(row=>({current:row.id===tokenId(token),expiresAt:new Date(row.data.expiresAt).toISOString()})),sessionScope:'active_sessions_bounded',sessionLimit:100};
 }
}
