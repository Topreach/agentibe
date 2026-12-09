import {SHARED_SCHEMA_VERSION,SHARED_SCHEMA_FINGERPRINT} from './schema.mjs';
export function pilotHostname(value){
 if(typeof value!=='string'||value.length>253||! /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,63}$/i.test(value))throw Error('Use the website hostname only.');
 return value.toLowerCase().replace(/^www\./,'');
}
// Read-only snapshot: no credential decryption, activation, orders, jobs or network effects.
export async function inspectSharedPilot(client,hostname){
 const host=pilotHostname(hostname);await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{
  await client.query("SET LOCAL statement_timeout='10s'");
  const schema=(await client.query('SELECT version,fingerprint FROM agentibe_schema_migrations ORDER BY version DESC LIMIT 1')).rows[0];
  if(schema?.version!==SHARED_SCHEMA_VERSION||schema.fingerprint!==SHARED_SCHEMA_FINGERPRINT)throw Error('Current shared schema required.');
  const sites=(await client.query('SELECT supplier_id,website_id FROM agentibe_supplier_websites WHERE website_key=$1 LIMIT 2',[host])).rows;
  if(sites.length>1)throw Error('Website ownership requires review.');
  const site=sites[0],connections=site?(await client.query('SELECT id,website_id,enabled,revision,config FROM agentibe_supplier_connections WHERE supplier_id=$1 AND account_website_id=$2 ORDER BY published_at DESC LIMIT 10',[site.supplier_id,site.website_id])).rows:[];
  const checks=[{label:'Registered website',status:site?'recorded':'action_required',detail:site?'Website ownership record exists.':'Add this website under the supplier account first.'}];
  const results=[];
  for(const connection of connections){
   const tests=(await client.query('SELECT status,created_at FROM agentibe_connection_tests WHERE supplier_id=$1 AND website_id=$2 AND revision=$3 ORDER BY created_at DESC LIMIT 1',[site.supplier_id,connection.website_id,connection.revision])).rows;
   const integrations=(await client.query("SELECT data->>'enabled' AS enabled,data->'source'->>'enabled' AS source_enabled,data->'source'->'test'->>'status' AS test_status FROM agentibe_shared_documents WHERE domain='merchant_integration' AND tenant_id='platform' AND data->>'connectionId'=$1 LIMIT 21",[connection.id])).rows;
   results.push({connectionId:connection.id,adapter:connection.config.type||'not_declared',published:connection.enabled,trackingApproved:connection.config.trackingApproved===true,latestMatchingCatalogueTest:tests[0]?.status||'not_recorded',lastTestAt:tests[0]?.created_at||null,reportingIntegrations:integrations.slice(0,20).map(i=>({enabled:i.enabled==='true',orderSourceConfigured:i.source_enabled==='true',knownOrderCheck:i.test_status||'not_recorded'})),reportingListTruncated:integrations.length>20});
  }
  checks.push({label:'Published connection',status:results.some(c=>c.published)?'recorded':'action_required',detail:results.length?'Review the connection and its current known-item test in admin.':'No published connection record found. Save and test this website connection, then request approval.'});
  checks.push({label:'Order confirmation',status:results.some(c=>c.reportingIntegrations.some(i=>i.enabled&&i.orderSourceConfigured&&i.knownOrderCheck==='reachable'))?'recorded':'action_required',detail:'Catalogue access alone cannot verify a purchase. A signed report and independent approved order source are required.'});
  let orders={paidOrders:'0',ledgerEntries:'0'};
  if(site){orders.paidOrders=(await client.query('SELECT count(*)::text AS n FROM agentibe_orders WHERE supplier_id=$1 AND (website_id=$2 OR website_id=ANY($3::text[]))',[site.supplier_id,site.website_id,connections.map(c=>c.website_id)])).rows[0].n;orders.ledgerEntries=(await client.query('SELECT count(*)::text AS n FROM agentibe_commission_ledger l JOIN agentibe_orders o ON o.key=l.order_key WHERE o.supplier_id=$1 AND (o.website_id=$2 OR o.website_id=ANY($3::text[]))',[site.supplier_id,site.website_id,connections.map(c=>c.website_id)])).rows[0].n;}
  await client.query('ROLLBACK');
  return {checkedAt:new Date().toISOString(),hostname:host,storage:'postgres',schemaVersion:schema.version,readOnly:true,externalRequests:0,credentialsDecrypted:false,checks,connections:results,observedRecords:orders,liveAcceptanceVerified:false,limitations:['Recorded checks are historical evidence, not a new supplier API test.','Production rejects Shopify test payments. Run sandbox orders in a separate staging runtime and database; never disable production checks.','Native Shopify/WooCommerce refund proof still requires the approved universal confirmation adapter.','Live collection must remain disabled until sandbox order, refund and reconciliation acceptance is complete.']};
 }catch(error){await client.query('ROLLBACK');throw error;}
}
