import {createHash,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import * as webpush from 'web-push';
import {validPushSubscription} from '../web-push-service.mjs';
import {requestOrigin} from '../request-origin.mjs';
import {cookieValue} from '../role-access.mjs';
import {publicStorageError} from '../storage-errors.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const domain=role=>{if(!['buyer','supplier'].includes(role))throw fail('Choose Buyer Bot or Seller Bot.');return 'push_'+role;};
const endpointId=value=>{if(typeof value!=='string'||value.length>2048)throw fail('Invalid notification device.');return hash(value);};
export class SharedPush {
 constructor({store,buyers,suppliers,keyRing,env=process.env,send=webpush.sendNotification.bind(webpush)}){
  Object.assign(this,{store,buyers,suppliers,send});this.keys=new Map();this.kid=keyRing?.current;
  for(const [kid,key] of Object.entries(keyRing?.keys||{})){if(!/^[-a-zA-Z0-9_]{1,40}$/.test(kid)||!Buffer.isBuffer(key)||key.length!==32)throw Error('Valid push encryption keys required.');this.keys.set(kid,Buffer.from(key));}
  if(!this.keys.has(this.kid))throw Error('Current push encryption key is unavailable.');
  this.publicKey=env.AGENTIBE_VAPID_PUBLIC_KEY;this.privateKey=env.AGENTIBE_VAPID_PRIVATE_KEY;this.subject=env.AGENTIBE_VAPID_SUBJECT;this.configured=false;
  if(this.publicKey&&this.privateKey&&/^(mailto:|https:\/\/)/.test(this.subject||''))try{webpush.getVapidHeaders('https://fcm.googleapis.com',this.subject,this.publicKey,this.privateKey,'aes128gcm');this.configured=true;}catch{}
  this.enabled=env.AGENTIBE_PUSH_ENABLED==='true'&&this.configured;
 }
 seal(role,userId,id,value){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',this.keys.get(this.kid),iv);c.setAAD(Buffer.from(JSON.stringify(['shared-push/1',role,userId,id,this.kid])));const bytes=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return {kid:this.kid,iv:iv.toString('hex'),tag:c.getAuthTag().toString('hex'),cipher:bytes.toString('hex')};}
 open(role,userId,id,value){try{if(!this.keys.has(value.kid)||! /^[a-f0-9]{24}$/.test(value.iv)||! /^[a-f0-9]{32}$/.test(value.tag)||! /^(?:[a-f0-9]{2}){1,8192}$/.test(value.cipher))throw Error();const d=createDecipheriv('aes-256-gcm',this.keys.get(value.kid),Buffer.from(value.iv,'hex'));d.setAAD(Buffer.from(JSON.stringify(['shared-push/1',role,userId,id,value.kid])));d.setAuthTag(Buffer.from(value.tag,'hex'));return validPushSubscription(JSON.parse(Buffer.concat([d.update(Buffer.from(value.cipher,'hex')),d.final()]).toString('utf8')));}catch{throw fail('Encrypted notification device is unavailable.',503);}}
 async active(role,userId,sessionHash,client=this.store.pool){domain(role);return !!(await client.query("SELECT 1 FROM agentibe_sessions s JOIN agentibe_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.user_id=$2 AND u.role=$3 AND s.expires_at>clock_timestamp()",[sessionHash,userId,role])).rowCount;}
 async status(role,userId){const row=await this.store.pool.query('SELECT count(*)::int AS n FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2',[domain(role),userId]);return {configured:this.configured,enabled:this.enabled,publicKey:this.enabled?this.publicKey:null,devices:row.rows[0].n};}
 async subscription(role,userId,sessionHash,input){
  const ownDomain=domain(role);if(input?.confirm!==true)throw fail('Confirm enabling notifications.');if(!this.enabled)throw fail('Push notifications are not configured.',503);
  const subscription=validPushSubscription(input.subscription),id=endpointId(subscription.endpoint);
  return this.store.transaction(async client=>{
   // The endpoint claim prevents a browser/device from silently crossing roles.
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['push-endpoint:'+id]);await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['push-owner:'+role+':'+userId]);
   if(!await this.active(role,userId,sessionHash,client))throw fail('Sign in again before enabling alerts.',401);
   const claim=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='push_claim' AND tenant_id='system' AND id=$1 FOR UPDATE",[id])).rows[0];
   if(claim&&(claim.data.role!==role||claim.data.userId!==userId))throw fail('Disable alerts for the previous account on this browser first.',409);
   const prior=(await client.query('SELECT revision FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3 FOR UPDATE',[ownDomain,userId,id])).rows[0];
   if(!prior&&(await client.query('SELECT count(*)::int AS n FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2',[ownDomain,userId])).rows[0].n>=10)throw fail('Remove a notification device before adding another.',409);
   if(!claim)await this.store.put('push_claim','system',id,{role,userId},{client});
   await this.store.put(ownDomain,userId,id,{envelope:this.seal(role,userId,id,subscription),sessionHash,at:new Date().toISOString()},{client,revision:prior?.revision||'0'});
   return {enabled:true};
  });
 }
 async deviceStatus(role,userId,sessionHash,endpoint){const row=await this.store.get(domain(role),userId,endpointId(endpoint));return {enabled:!!row&&row.data.sessionHash===sessionHash&&await this.active(role,userId,sessionHash)};}
 async remove(role,userId,endpoint){const id=endpointId(endpoint);domain(role);return this.store.transaction(async client=>{
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['push-endpoint:'+id]);
  const claim=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='push_claim' AND tenant_id='system' AND id=$1 FOR UPDATE",[id])).rows[0];
  if(claim&&(claim.data.role!==role||claim.data.userId!==userId))throw fail('Notification device belongs to another account.',403);
  await client.query('DELETE FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3',[domain(role),userId,id]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain='push_claim' AND tenant_id='system' AND id=$1",[id]);return {enabled:false};
 });}
 async enqueue(client,job){const role=job.queue==='supplier_notification'?'supplier':job.queue==='buyer_notification'?'buyer':null;if(!role)throw fail('Invalid notification queue.');
  const rows=(await client.query('SELECT id,revision FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 ORDER BY sequence LIMIT 10',[domain(role),job.tenant_id])).rows;
  for(const row of rows)await this.store.enqueue(job.tenant_id,'web_push_delivery',job.id+':'+row.id,{role,deviceId:row.id,revision:row.revision,noticeId:job.id},{client});
 }
 handler(){return async(payload,context)=>{
  domain(payload.role);if(!/^[a-f0-9]{64}$/.test(payload.deviceId||''))throw fail('Invalid push job.');
  if(!this.enabled)throw fail('Push delivery is disabled.',503);
  const row=await this.store.get(domain(payload.role),context.tenantId,payload.deviceId);let status='suppressed';
  if(row&&String(row.revision)===String(payload.revision)&&await this.active(payload.role,context.tenantId,row.data.sessionHash)){
   const subscription=this.open(payload.role,context.tenantId,payload.deviceId,row.data.envelope);
   if(context.signal.aborted)throw Error('push_cancelled');
   try{await this.send(subscription,JSON.stringify({title:payload.role==='supplier'?'Agentibe Seller Bot':'Agentibe Buyer Bot',body:'You have new activity. Open Agentibe to view it securely.',tag:context.id,url:payload.role==='supplier'?'/supplier/dashboard':'/buy',role:payload.role}),{TTL:60,timeout:5000,vapidDetails:{subject:this.subject,publicKey:this.publicKey,privateKey:this.privateKey}});status='sent';}
   catch(error){if(![404,410].includes(error.statusCode))throw Object.assign(Error('Notification provider temporarily unavailable.'),{code:'push_provider_unavailable'});status='expired';}
  }
  return context.commit(async(client,job)=>{
   if(status==='expired'){
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['push-endpoint:'+payload.deviceId]);
    const deleted=await client.query('DELETE FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3 AND revision=$4 RETURNING id',[domain(payload.role),context.tenantId,payload.deviceId,payload.revision]);
    if(deleted.rowCount)await client.query("DELETE FROM agentibe_shared_documents WHERE domain='push_claim' AND tenant_id='system' AND id=$1",[payload.deviceId]);
   }
   await this.store.put('push_delivery',context.tenantId,job.id,{status,role:payload.role,at:new Date().toISOString()},{client});return {status};
  });
 };}
 async handle(request,response,{json,body}){
  const url=new URL(request.url,'http://local');if(url.pathname!=='/api/role-push')return false;
  try{
   const role=url.searchParams.get('role');domain(role);
   if(!['GET','POST'].includes(request.method))throw fail('Use GET or POST.',405);
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request))throw fail('Same-origin request required.',403);
   const auth=role==='supplier'?this.suppliers:this.buyers,token=cookieValue(request,role==='supplier'?'agentibe_supplier_session':'agentibe_buyer_session'),user=await auth.session(token);if(!user)throw fail('Sign in to manage device notifications.',401);
   if(request.method==='GET'){json(response,200,await this.status(role,user.id));return true;}
   if(!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON required.',415);
   const limitKey=hash('role-push:'+role+':'+user.id),limited=(await this.store.pool.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '1 minute') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 minute' ELSE agentibe_auth_limits.until_at END RETURNING count",[limitKey])).rows[0];if(limited.count>60)throw fail('Device notification request limit reached. Retry in one minute.',429);const input=await body(request,8192),sessionHash=hash(token);if(!input||typeof input!=='object'||Array.isArray(input))throw fail('Choose a valid notification action.');let result;
   if(input.action==='subscribe')result=await this.subscription(role,user.id,sessionHash,input);
   else if(input.action==='unsubscribe')result=await this.remove(role,user.id,input.endpoint);
   else if(input.action==='device_status')result=await this.deviceStatus(role,user.id,sessionHash,input.endpoint);
   else throw fail('Choose a notification action.');json(response,200,result);
  }catch(cause){const error=publicStorageError(cause);json(response,[400,401,403,405,409,413,415,429,503].includes(error.status)?error.status:400,{error:error.message});}
  return true;
 }
}
