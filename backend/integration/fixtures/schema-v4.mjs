// Frozen schema-v4 compatibility guard from release ab2e7ad, used only by migration tests.
import {ACCOUNT_MAIL_SCHEMA} from '../../src/shared/account-mail.mjs';
import {ADMISSION_SCHEMA} from '../../src/shared/admission.mjs';
import {createHash} from 'node:crypto';
import {SHARED_SCHEMA} from '../../src/shared/postgres.mjs';
import {AUTH_SCHEMA} from '../../src/shared/auth.mjs';
import {ACCOUNTS_SCHEMA} from '../../src/shared/accounts.mjs';
import {ONBOARDING_SCHEMA} from '../../src/shared/onboarding.mjs';
import {CREDENTIAL_SCHEMA} from '../../src/shared/credentials.mjs';
import {REGISTRY_SCHEMA} from '../../src/shared/registry.mjs';
import {COMMERCE_SCHEMA} from '../../src/shared/commerce.mjs';
import {ENQUIRY_SCHEMA} from '../../src/shared/enquiries.mjs';
import {QUOTATION_SCHEMA} from '../../src/shared/quotations.mjs';
import {MOBILE_SCHEMA} from '../../src/shared/mobile-access.mjs';
export const SHARED_SCHEMA_VERSION=4;
const schemas=[SHARED_SCHEMA,AUTH_SCHEMA,ACCOUNT_MAIL_SCHEMA,ACCOUNTS_SCHEMA,ONBOARDING_SCHEMA,CREDENTIAL_SCHEMA,ADMISSION_SCHEMA,REGISTRY_SCHEMA,COMMERCE_SCHEMA,ENQUIRY_SCHEMA,QUOTATION_SCHEMA,MOBILE_SCHEMA];
export const SHARED_SCHEMA_FINGERPRINT=createHash('sha256').update(schemas.map(sql=>sql.replaceAll('\r\n','\n')).join('\n')).digest('hex');
const fail=()=>Object.assign(Error('Shared schema is missing or incompatible. Run the reviewed schema migration before starting this release.'),{status:503,code:'shared_schema_required'});
async function requireSnapshotTypes(client){
 const tables=['agentibe_supplier_accounts','agentibe_orders','agentibe_onboarding_drafts','agentibe_supplier_connections','agentibe_search_offers','agentibe_shared_referrals','agentibe_quotations'],columns=tables.map(name=>name==='agentibe_supplier_connections'?'config':'data');
 const mismatch=(await client.query("SELECT f.table_name FROM unnest($1::text[],$2::text[]) AS f(table_name,column_name) LEFT JOIN pg_attribute a ON a.attrelid=to_regclass(f.table_name) AND a.attname=f.column_name AND NOT a.attisdropped WHERE a.atttypid IS DISTINCT FROM 'json'::regtype",[tables,columns])).rows;
 if(mismatch.length)throw fail();
 const slots=await client.query("SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('agentibe_capacity_leases') AND attname='slot' AND atttypid='integer'::regtype AND NOT attisdropped");if(!slots.rowCount)throw fail();
 const token=await client.query("SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('agentibe_capacity_leases') AND attname='token' AND NOT attnotnull AND NOT attisdropped");if(!token.rowCount)throw fail();
}
// One checked-out connection and transaction covers every table and the receipt.
// This command never decrypts credentials, converts data or activates suppliers.
export async function migrateSharedSchema(store){
 return store.transaction(async client=>{
  await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-complete-shared-schema'))");
  await client.query('CREATE TABLE IF NOT EXISTS agentibe_schema_migrations(version INTEGER PRIMARY KEY,fingerprint TEXT NOT NULL,applied_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp())');
  const rows=(await client.query('SELECT version,fingerprint FROM agentibe_schema_migrations ORDER BY version DESC LIMIT 1')).rows;
  if(rows[0]&&(rows[0].version>SHARED_SCHEMA_VERSION||rows[0].version===SHARED_SCHEMA_VERSION&&rows[0].fingerprint!==SHARED_SCHEMA_FINGERPRINT))throw fail();
  for(const sql of schemas)await client.query(sql);
  await requireSnapshotTypes(client);
  await client.query('INSERT INTO agentibe_schema_migrations(version,fingerprint) VALUES($1,$2) ON CONFLICT(version) DO NOTHING',[SHARED_SCHEMA_VERSION,SHARED_SCHEMA_FINGERPRINT]);
  return {schemaPrepared:true,version:SHARED_SCHEMA_VERSION,fingerprint:SHARED_SCHEMA_FINGERPRINT,runtimeCutover:false};
 });
}
export async function requireSharedSchema(store){
 try{
  const row=(await store.pool.query('SELECT version,fingerprint FROM agentibe_schema_migrations ORDER BY version DESC LIMIT 1')).rows[0];
  if(row?.version!==SHARED_SCHEMA_VERSION||row.fingerprint!==SHARED_SCHEMA_FINGERPRINT)throw fail();
  // A retained receipt cannot hide an accidentally dropped critical table.
  const names=['buyer_recommendation_preferences','buyer_recommendation_digests','buyer_recommendation_seen','buyer_favourites','agentibe_shared_documents','agentibe_auth_limits','agentibe_users','agentibe_sessions','agentibe_supplier_accounts','agentibe_orders','agentibe_onboarding_drafts','agentibe_supplier_credentials','agentibe_supplier_connections','agentibe_supplier_routing','agentibe_search_offers','agentibe_shared_referrals','agentibe_enquiries','agentibe_quotations','agentibe_mobile_authorizations','agentibe_shared_jobs','agentibe_capacity_leases','agentibe_supplier_email_tokens'];
  const missing=(await store.pool.query('SELECT name FROM unnest($1::text[]) AS name WHERE to_regclass(name) IS NULL',[names])).rows;
  if(missing.length)throw fail();
  await requireSnapshotTypes(store.pool);
  if(!(await store.health()).writable)throw fail();
  return {version:row.version,writable:true};
 }catch(error){if(error.code==='42P01')throw fail();throw error;}
}
