import {createHash,randomBytes} from 'node:crypto';
import {websiteIdentity} from '../website-identity.mjs';
const hash=v=>createHash('sha256').update(v).digest('hex');
const fail=(m,status=409)=>Object.assign(Error(m),{status});
export async function assertSupplierRegistrationAllowed(client,email,websites=[],{lock=true}={}){
 const identities=[hash('email:'+String(email).trim().toLowerCase()),...websites.map(url=>hash('website:'+websiteIdentity(url).key))];
 if(lock)for(const id of [...new Set(identities)].sort())await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-identity:'+id]);
 if((await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_registration_block' AND tenant_id='platform' AND id=ANY($1::text[]) LIMIT 1",[identities])).rowCount)throw fail('This supplier identity is restricted from registering.');
}
export class SharedSupplierLifecycle{
 constructor({store,auth,accounts}){Object.assign(this,{store,auth,accounts});}
 async save(client,domain,tenant,id,data){const row=(await client.query('SELECT revision FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3 FOR UPDATE',[domain,tenant,id])).rows[0];return this.store.put(domain,tenant,id,data,{client,revision:row?.revision||'0'});}
 async revoke(client,id){
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-access:'+id]);
  await client.query('DELETE FROM agentibe_password_resets WHERE user_id=$1',[id]);
  await client.query('DELETE FROM agentibe_supplier_email_tokens WHERE user_id=$1',[id]);
  await client.query('DELETE FROM agentibe_sessions WHERE user_id=$1',[id]);
  await client.query('DELETE FROM agentibe_supplier_credentials WHERE supplier_id=$1',[id]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain IN('push_supplier','native_push_supplier') AND tenant_id=$1",[id]);
  await client.query("DELETE FROM agentibe_shared_documents WHERE domain IN('push_claim','native_claim') AND tenant_id='system' AND (data->>'userId'=$1 OR data->>'user'=$1)",[id]);
  await client.query('UPDATE agentibe_supplier_connections SET enabled=false WHERE supplier_id=$1',[id]);
  await client.query('UPDATE agentibe_supplier_routing SET enabled=false WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1)',[id]);
  await client.query("UPDATE agentibe_shared_documents SET data=(data-'envelope'-'source')||'{\"enabled\":false}'::jsonb,revision=revision+1,updated_at=clock_timestamp() WHERE domain='merchant_integration' AND data->>'supplierId'=$1",[id]);
 }
 async recordBlock(client,id,reason,actor){
  const user=(await client.query("SELECT email FROM agentibe_users WHERE id=$1 AND role='supplier' FOR UPDATE",[id])).rows[0];if(!user)throw fail('Supplier account not found.',404);
  const websites=(await client.query('SELECT website_key FROM agentibe_supplier_websites WHERE supplier_id=$1',[id])).rows;
  const retired=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='supplier_retired_identity' AND tenant_id=$1 AND id='current'",[id])).rows[0];const identities=[hash('email:'+user.email.toLowerCase()),...websites.map(w=>hash('website:'+w.website_key)),...(retired?.data.identities||[])];
  for(const key of [...new Set(identities)].sort()){await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-identity:'+key]);await this.save(client,'supplier_registration_block','platform',key,{supplierId:id,reason,actorId:actor.id,at:new Date().toISOString()});}
  await this.save(client,'supplier_lifecycle',id,'current',{status:'blocked',reason,actorId:actor.id,at:new Date().toISOString()});await this.revoke(client,id);
 }
 async confirmedWarning(client,id,actor){
  const policy=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='admin_config' AND tenant_id='platform' AND id='supplier_policy'")).rows[0],limit=policy?.data?.value?.warningLimit||3;
  const count=Number((await client.query("SELECT count(*)::text AS n FROM agentibe_shared_documents WHERE domain='supplier_admin_case' AND tenant_id=$1 AND data->>'decision'='warning' AND data->>'status'='closed'",[id])).rows[0].n);
  if(count>=limit){const reason='Blocked after '+count+' confirmed supplier warnings (threshold '+limit+').';await this.accounts.unit(id,{writeAccount:true,client},domain=>domain.setStatus(id,'removed',reason,{id:actor.id,role:'admin'}));await this.recordBlock(client,id,reason,actor);}
  return {confirmedWarnings:count,warningLimit:limit,blocked:count>=limit};
 }
 async close(user,{password,confirm,confirmation},token,{emailProof=null,client:outerClient=null}={}){
  if(confirm!==true||confirmation!=='DELETE')throw fail('Type DELETE and confirm account deletion.',400);
  const proof=emailProof||await this.auth.confirmPassword(user.id,password);
  const operation=async client=>{
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-moderation:'+user.id]);
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['account:'+user.id]);
   const current=await this.auth.user(user.id,{client,lock:true});
   if(!current||current.password_hash!==proof.password_hash||(!emailProof&&!(await client.query('SELECT 1 FROM agentibe_sessions WHERE user_id=$1 AND token_hash=$2 AND expires_at>clock_timestamp()',[user.id,hash(token||'')])).rowCount))throw fail('Sign in again before deleting your account.',401);
   if((await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_lifecycle' AND tenant_id=$1 AND id='current'",[user.id])).rowCount)throw fail('This account already has a participation restriction.');
   const priorStatus=await this.accounts.unit(user.id,{writeAccount:true,client},async domain=>{const status=domain.account(user.id).status;await domain.setStatus(user.id,'removed','Supplier requested account deletion.',{id:user.id,role:'admin'});return status;});
   const warnings=(await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='supplier_admin_case' AND tenant_id=$1 AND (data->>'decision'='warning' OR data->>'status' NOT IN('closed','resolved','cancelled')) LIMIT 1",[user.id])).rowCount,participationRestricted=['suspended','removed'].includes(priorStatus)||!!warnings;
   const outstanding=(await client.query("SELECT 1 FROM agentibe_account_totals WHERE supplier_id=$1 AND (outstanding<>0 OR reversal_due<>0) UNION ALL SELECT 1 FROM agentibe_shared_documents e WHERE e.domain='merchant_event' AND e.data->>'status'='awaiting_confirmation' AND e.tenant_id IN(SELECT id FROM agentibe_shared_documents WHERE domain='merchant_integration' AND data->>'supplierId'=$1) LIMIT 1",[user.id])).rowCount;
   const websites=(await client.query('SELECT website_key FROM agentibe_supplier_websites WHERE supplier_id=$1',[user.id])).rows;await this.save(client,'supplier_retired_identity',user.id,'current',{identities:[hash('email:'+current.email.toLowerCase()),...websites.map(w=>hash('website:'+w.website_key))]});
   if(outstanding||participationRestricted)await this.recordBlock(client,user.id,'Unresolved financial or participation obligations at account closure.',{id:user.id});
   await this.save(client,'supplier_lifecycle',user.id,'current',{status:'closed',closedAt:new Date().toISOString(),financialRecordsRetained:true,unresolvedObligations:!!outstanding,participationReviewRequired:participationRestricted});
   await this.revoke(client,user.id);
   // Do not remove immutable orders, ledger, complaints or audit evidence.
   await client.query("UPDATE agentibe_users SET email=$2,salt='',password_hash='',registration=NULL,draft_token=$3 WHERE id=$1",[user.id,user.id+'@closed.agentibe.invalid',randomBytes(32).toString('hex')]);
   await client.query("UPDATE agentibe_supplier_accounts SET data=jsonb_set(data::jsonb,'{profile}',$2::jsonb)::json,revision=revision+1 WHERE id=$1",[user.id,JSON.stringify({businessName:'Closed supplier account'})]);
   const drafts=(await client.query('SELECT id FROM agentibe_onboarding_drafts WHERE owner_id=$1',[user.id])).rows.map(row=>row.id);
   if(drafts.length){await client.query('DELETE FROM agentibe_onboarding_websites WHERE draft_id=ANY($1::text[])',[drafts]);await client.query('DELETE FROM agentibe_onboarding_drafts WHERE owner_id=$1',[user.id]);}
   if(!outstanding&&!participationRestricted)await client.query('DELETE FROM agentibe_supplier_websites WHERE supplier_id=$1',[user.id]);
   await this.save(client,'supplier_closure_audit',user.id,'current',{at:new Date().toISOString(),actorId:user.id,financialRecordsRetained:true});
   return {closed:true,signedOut:true,financialRecordsRetained:true};
  };return outerClient?operation(outerClient):this.store.transaction(operation);
 }
}
