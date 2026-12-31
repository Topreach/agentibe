import {requestLanguage} from '../account-language.mjs';
import {publicPrivacy} from '../privacy-policy.mjs';
import {createHash,randomBytes} from 'node:crypto';
import {cookieValue} from '../role-access.mjs';
import {requestOrigin} from '../request-origin.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const roles=new Set(['buyer','supplier']);
export function deletionPolicy(record){
 const value=record?.data?.value||{};
 const configured=publicPrivacy(value,record?.revision||0).configured;
 return {configured,retentionDays:configured?value.retentionDays:null,retentionReason:configured?value.retentionReason:'Account retention policy requires operator configuration.',revision:String(record?.revision||'0')};
}

/** Owner-confirmed deletion; token purposes and financial evidence stay separate. */
export class SharedAccountDeletion{
 constructor({store,buyers,suppliers,buyerMail,supplierMail,lifecycle,publicOrigin}){Object.assign(this,{store,buyers,suppliers,buyerMail,supplierMail,lifecycle,publicOrigin});}
 auth(role){if(!roles.has(role))throw fail('Choose Buyer or Supplier.');return role==='buyer'?this.buyers:this.suppliers;}
 async policy(client=this.store.pool){const row=(await client.query("SELECT revision,data FROM agentibe_shared_documents WHERE domain='admin_config' AND tenant_id='platform' AND id='privacy'")).rows[0];return deletionPolicy(row);}
 async request(role,user,address,language){
  const auth=this.auth(role),mail=role==='buyer'?this.buyerMail:this.supplierMail;await mail.configured();
  await auth.limit('deletion:'+address,'deletion:'+user.email);
  return this.store.transaction(async client=>{
   const current=await auth.user(user.id,{client,lock:true});if(!current||current.email!==user.email)throw fail('Sign in again before requesting deletion.',401);
   const policy=await this.policy(client);if(!policy.configured)throw fail('The operator must configure the account-retention policy before automatic deletion is available. Contact support.',503);
   await client.query("DELETE FROM agentibe_shared_documents WHERE domain='account_deletion_token' AND tenant_id=$1",[user.id]);
   const token=randomBytes(32).toString('hex'),expiresAt=(await client.query("SELECT clock_timestamp()+interval '30 minutes' AS at")).rows[0].at.toISOString();
   await this.store.put('account_deletion_token',user.id,hash(token),{role,emailHash:hash(current.email),saltHash:hash(current.salt),policyRevision:policy.revision,expiresAt},{client});
   await mail.schedule(client,current,'account_deletion',token,language?{language}:{});
   return {queued:true,message:'A one-time deletion confirmation link has been emailed. Your account remains active until you open it and confirm deletion.',policy};
  });
 }
 async confirm(role,input){
  const auth=this.auth(role);if(input.confirm!==true||input.confirmation!=='DELETE'||typeof input.token!=='string'||! /^[a-f0-9]{64}$/.test(input.token))throw fail('Type DELETE and confirm a valid deletion link.');
  const tokenId=hash(input.token),initial=(await this.store.pool.query("SELECT tenant_id FROM agentibe_shared_documents WHERE domain='account_deletion_token' AND id=$1 AND data->>'role'=$2 AND (data->>'expiresAt')::timestamptz>clock_timestamp()",[tokenId,role])).rows[0];if(!initial)throw fail('Deletion link is invalid or expired. Request a new link.');
  return this.store.transaction(async client=>{
   const id=initial.tenant_id;
   if(role==='supplier')for(const key of ['supplier-moderation:','account:'])await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[key+id]);
   const user=await auth.user(id,{client,lock:true});
   const row=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='account_deletion_token' AND tenant_id=$1 AND id=$2 AND (data->>'expiresAt')::timestamptz>clock_timestamp() FOR UPDATE",[id,tokenId])).rows[0];
   const policy=await this.policy(client);
   if(!user||!row||row.data.role!==role||row.data.emailHash!==hash(user.email)||row.data.saltHash!==hash(user.salt))throw fail('Deletion link is invalid or expired.');
   if(!policy.configured||policy.revision!==row.data.policyRevision)throw fail('Retention information changed. Request a new deletion link and review it.',409);
   if(role==='supplier')await this.lifecycle.close(user,{confirm:true,confirmation:'DELETE'},null,{emailProof:user,client});
   const sessionHashes=(await client.query('SELECT token_hash FROM agentibe_sessions WHERE user_id=$1',[id])).rows.map(r=>r.token_hash);
   await client.query('DELETE FROM agentibe_sessions WHERE user_id=$1',[id]);
   await client.query('DELETE FROM agentibe_mobile_authorizations WHERE user_id=$1',[id]);
   await client.query('DELETE FROM agentibe_password_resets WHERE user_id=$1',[id]);
   await client.query('DELETE FROM agentibe_supplier_email_tokens WHERE user_id=$1',[id]);
   await client.query('DELETE FROM agentibe_buyer_history WHERE user_id=$1',[id]);
   for(const table of ['buyer_favourites','buyer_recommendation_preferences','buyer_recommendation_digests','buyer_recommendation_seen','buyer_recommendation_security'])await client.query('DELETE FROM '+table+' WHERE buyer_id=$1',[id]);
   if(sessionHashes.length){await client.query('DELETE FROM agentibe_buyer_focus WHERE owner=ANY($1::text[])',[sessionHashes]);await client.query('DELETE FROM agentibe_search_offers WHERE owner=ANY($1::text[])',[sessionHashes]);}
   const ephemeral=['account_language','push_buyer','push_supplier','native_push_buyer','native_push_supplier','supplier_growth_preferences','supplier_growth_report','supplier_competition_report','supplier_competition_job','extension_pair','extension_pair_current','extension_device','account_deletion_token'];
   await client.query('DELETE FROM agentibe_shared_documents WHERE tenant_id=$1 AND domain=ANY($2::text[])',[id,ephemeral]);
   await client.query("DELETE FROM agentibe_shared_documents WHERE domain IN('push_claim','native_claim','extension_device_lookup') AND (data->>'userId'=$1 OR data->>'user'=$1 OR data->>'supplierId'=$1)",[id]);
   await client.query("DELETE FROM agentibe_shared_jobs WHERE tenant_id=$1 AND queue IN('supplier_account_mail','buyer_account_mail','supplier_research','supplier_notification','buyer_notification','native_push_delivery','web_push_delivery')",[id]);
   if(role==='supplier'){
    await client.query("DELETE FROM agentibe_shared_documents c USING agentibe_shared_documents o WHERE o.domain='supplier_mfa_owner' AND o.tenant_id=$1 AND c.domain='supplier_mfa_challenge' AND c.tenant_id='supplier' AND c.id=o.id",[id]);
    await client.query("DELETE FROM agentibe_shared_documents WHERE tenant_id=$1 AND domain IN('supplier_second_factor','supplier_mfa_owner')",[id]);
    await client.query('DELETE FROM agentibe_supplier_catalog WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1)',[id]);
    await client.query('DELETE FROM agentibe_supplier_knowledge WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1)',[id]);
    await client.query("UPDATE agentibe_supplier_connections SET config=json_build_object('type',config->>'type','accountDeleted',true),enabled=false WHERE supplier_id=$1",[id]);
    await client.query('DELETE FROM agentibe_connection_tests WHERE supplier_id=$1',[id]);
   }
   await client.query("UPDATE agentibe_users SET email=$2,email_verified=false,google_sub=NULL,salt=$3,password_hash='',registration=NULL WHERE id=$1",[id,id+'@deleted.agentibe.invalid',randomBytes(16).toString('hex')]);
   const expiresAt=(await client.query("SELECT clock_timestamp()+($1::int*interval '1 day') AS at",[policy.retentionDays])).rows[0].at.toISOString();
   await this.store.put('account_lifecycle',id,'current',{status:'deleted',role,deletedAt:new Date().toISOString(),retainedRecordReviewAt:expiresAt,retentionDays:policy.retentionDays,retentionReason:policy.retentionReason,personalAccountDataRemoved:true,financialAndDisputeRecordsRetained:true},{client});
   return {deleted:true,signedOut:true,personalAccountDataRemoved:true,financialAndDisputeRecordsRetained:true,retainedRecordReviewAt:expiresAt,message:'Your account has been deleted and access revoked. Necessary transaction, dispute and audit records are retained under the published policy.'};
  });
 }
 async handle(request,response,{json,body}){
  const url=new URL(request.url,'http://local');if(url.pathname!=='/api/account-deletion')return false;
  try{
   const role=url.searchParams.get('role'),auth=this.auth(role);
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request,{publicOrigin:this.publicOrigin}))throw fail('Same-origin request required.',403);
   if(request.method==='GET'){const user=await auth.session(cookieValue(request,'agentibe_'+role+'_session'));if(!user)throw fail('Sign in to manage account deletion.',401);json(response,200,{policy:await this.policy()});return true;}
   if(request.method!=='POST'||!request.headers['content-type']?.startsWith('application/json'))throw fail('Use a JSON POST.',405);
   const input=await body(request,4096);let result;
   if(input.action==='confirm')result=await this.confirm(role,input);
   else if(input.action==='request'){const user=await auth.session(cookieValue(request,'agentibe_'+role+'_session'));if(!user)throw fail('Sign in before requesting deletion.',401);if(input.confirm!==true)throw fail('Confirm your deletion request.');result=await this.request(role,user,request.socket?.remoteAddress||'local',requestLanguage(request));}
   else throw fail('Choose a deletion action.');if(result.deleted)response.setHeader('Set-Cookie','agentibe_'+role+'_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');json(response,200,result);
  }catch(error){json(response,error.status||503,{error:error.status?error.message:'Account deletion is temporarily unavailable.'});}return true;
 }
}
