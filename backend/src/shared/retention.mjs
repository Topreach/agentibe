import {requireSharedSchema} from './schema.mjs';
// An explicit allowlist of disposable authentication state. Business records,
// financial ledgers, webhook deduplication and command journals are never pruned.
const targets=[
 ['supplierMfaChallenges','agentibe_shared_documents',"domain='supplier_mfa_challenge' AND tenant_id='supplier' AND CASE WHEN jsonb_typeof(data->'expiresAt')='number' THEN (data->>'expiresAt')::numeric ELSE NULL END < extract(epoch FROM clock_timestamp()-interval '1 day')*1000"],
 ['orphanSupplierMfaOwners','agentibe_shared_documents',"domain='supplier_mfa_owner' AND NOT EXISTS(SELECT 1 FROM agentibe_shared_documents c WHERE c.domain='supplier_mfa_challenge' AND c.tenant_id='supplier' AND c.id=agentibe_shared_documents.id)"],
 ['accountDeletionTokens','agentibe_shared_documents',"domain='account_deletion_token' AND (data->>'expiresAt')::timestamptz<clock_timestamp()-interval '1 day'"],
 ['extensionAuthorization','agentibe_shared_documents',"domain IN('extension_pair','extension_pair_current','extension_device','extension_device_lookup') AND CASE WHEN jsonb_typeof(data->'expiresAt')='number' THEN (data->>'expiresAt')::numeric ELSE NULL END < extract(epoch FROM clock_timestamp()-interval '1 day')*1000"],
 ['sessions','agentibe_sessions',"expires_at<clock_timestamp()-interval '1 day'"],
 ['rateLimits','agentibe_auth_limits','until_at<clock_timestamp()'],
 ['passwordResets','agentibe_password_resets',"expires_at<clock_timestamp()-interval '1 day'"],
 ['companyEmailTokens','agentibe_supplier_email_tokens',"expires_at<clock_timestamp()-interval '1 day'"],
 ['mobileAuthorizations','agentibe_mobile_authorizations',"expires_at<clock_timestamp()-interval '1 day'"],
 ['oauthStates','agentibe_shared_documents',"domain='buyer_google_state' AND tenant_id='public' AND CASE WHEN jsonb_typeof(data->'expiresAt')='number' THEN (data->>'expiresAt')::numeric ELSE NULL END < extract(epoch FROM clock_timestamp()-interval '1 day')*1000"],
 ['adminChallenges','agentibe_shared_documents',"domain='admin_challenge' AND tenant_id='admin' AND CASE WHEN jsonb_typeof(data->'expiresAt')='number' THEN (data->>'expiresAt')::numeric ELSE NULL END < extract(epoch FROM clock_timestamp()-interval '1 day')*1000"],
 ['aiOutcomes','agentibe_shared_documents',"domain='ai_outcome' AND updated_at<clock_timestamp()-interval '400 days'"],
 ['adminSessions','agentibe_shared_documents',"domain='admin_session' AND tenant_id='admin' AND CASE WHEN jsonb_typeof(data->'expiresAt')='number' THEN (data->>'expiresAt')::numeric ELSE NULL END < extract(epoch FROM clock_timestamp()-interval '1 day')*1000"],
 ['orphanAdminSessionOwners','agentibe_shared_documents',"domain='admin_session_owner' AND NOT EXISTS(SELECT 1 FROM agentibe_shared_documents s WHERE s.domain='admin_session' AND s.tenant_id='admin' AND s.id=agentibe_shared_documents.id)"]
];
export class SharedRetention {
 constructor({store}){this.store=store;}
 async run({apply=false,batchSize=250}={}){
  if(typeof apply!=='boolean'||!Number.isInteger(batchSize)||batchSize<1||batchSize>1000)throw Object.assign(Error('Use a retention batch size of 1–1000 and an explicit apply flag.'),{status:400});
  await requireSharedSchema(this.store);const counts={};
  for(const [name,table,predicate] of targets){
   // ctid is used only within the same SQL statement, never persisted as a key.
   const operation=client=>client.query(apply?
    `WITH victims AS MATERIALIZED(SELECT ctid FROM ${table} WHERE ${predicate} LIMIT $1 FOR UPDATE SKIP LOCKED) DELETE FROM ${table} t USING victims v WHERE t.ctid=v.ctid RETURNING 1`:
    `SELECT 1 FROM ${table} WHERE ${predicate} LIMIT $1`,[batchSize]);
   const result=apply?await this.store.transaction(operation):await operation(this.store.pool);counts[name]=result.rowCount;
  }
  return {mode:apply?'applied':'dry_run',batchSize,counts,countScope:'bounded_per_target',businessRecordsPruned:false};
 }
}
