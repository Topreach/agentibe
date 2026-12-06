import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedRetention} from '../src/shared/retention.mjs';
import {registryFixture} from './registry-fixture.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL}),other=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);const cleanup=new SharedRetention({store}),second=new SharedRetention({store:other});test.after(async()=>{await store.close();await other.close();});
const expired={expiresAt:Date.now()-3*86400000},active={expiresAt:Date.now()+86400000};
test('cleanup previews bounded expired authentication state, leaves live state and protects all business history',async()=>{
 const supplier=await registryFixture(store),buyer='buyer-'+randomUUID();await store.pool.query("INSERT INTO agentibe_users(id,role,email,salt,password_hash) VALUES($1,'buyer',$2,'fixture','fixture')",[buyer,randomUUID()+'@example.com']);
 for(const [id,when] of [['expired','-3 days'],['active','1 day']]){
  const token=randomBytes(32).toString('hex');await store.pool.query("INSERT INTO agentibe_sessions(token_hash,user_id,expires_at) VALUES($1,$2,clock_timestamp()+$3::interval)",[token,buyer,when]);
  await store.pool.query("INSERT INTO agentibe_password_resets(token_hash,user_id,issued_salt,expires_at) VALUES($1,$2,'fixture',clock_timestamp()+$3::interval)",[token,buyer,when]);
  await store.pool.query("INSERT INTO agentibe_supplier_email_tokens(token_hash,user_id,email,expires_at) VALUES($1,$2,'synthetic@example.com',clock_timestamp()+$3::interval)",[token,supplier.id,when]);
  await store.pool.query("INSERT INTO agentibe_mobile_authorizations(id,secret_hash,code_hash,role,expires_at) VALUES($1,'fixture',$2,'buyer',clock_timestamp()+$3::interval)",[id,token,when]);
  await store.put('buyer_google_state','public',id,id==='expired'?expired:active);await store.put('admin_challenge','admin',id,id==='expired'?expired:active);await store.put('admin_session','admin',id,id==='expired'?expired:active);await store.put('admin_session_owner','operator-fixture',id,{});
 }
 await store.put('buyer_google_state','public','malformed',{expiresAt:'not-a-timestamp'});await store.put('supplier_support',supplier.id,'case-to-preserve',{status:'closed',at:'2000-01-01'});await store.put('admin_audit','admin','audit-to-preserve',{at:'2000-01-01'});await store.put('support_command',buyer,'old-request-to-preserve',{fingerprint:'immutable'});
 await store.pool.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES('expired-quota',1,clock_timestamp()-interval '1 day'),('active-quota',1,clock_timestamp()+interval '1 day')");
 const orderId='retention-sale-'+randomUUID();await supplier.accounts.recordPaidSale(supplier.id,{eventId:'paid-'+orderId,orderId,websiteId:supplier.siteId,referralId:'ref-'+orderId,buyerAccountId:buyer,currency:'USD',totalMinor:10000,eligibleMinor:10000,evidenceRef:'synthetic-verified',lines:[{productId:'chair',title:'Chair',quantity:1}]},supplier.integration);
 const financial=await store.pool.query('SELECT key,data FROM agentibe_orders'),preview=await cleanup.run();assert.equal(preview.mode,'dry_run');assert.equal(preview.counts.oauthStates,1);assert.ok(await store.get('buyer_google_state','public','expired'));
 const result=await cleanup.run({apply:true});assert.equal(result.businessRecordsPruned,false);assert.equal(await store.get('buyer_google_state','public','expired'),null);assert.ok(await store.get('buyer_google_state','public','active'));assert.ok(await store.get('buyer_google_state','public','malformed'));assert.equal(await store.get('admin_session_owner','operator-fixture','expired'),null);assert.ok(await store.get('admin_session_owner','operator-fixture','active'));assert.equal((await store.pool.query("SELECT 1 FROM agentibe_mobile_authorizations WHERE id='active'")).rowCount,1);
 assert.deepEqual((await store.pool.query('SELECT key,data FROM agentibe_orders')).rows,financial.rows);for(const [domain,tenant,id] of [['supplier_support',supplier.id,'case-to-preserve'],['admin_audit','admin','audit-to-preserve'],['support_command',buyer,'old-request-to-preserve']])assert.ok(await store.get(domain,tenant,id));assert.equal((await store.pool.query("SELECT 1 FROM agentibe_auth_limits WHERE id='active-quota'")).rowCount,1);
});
test('per-target limits and competing cleanup nodes do not remove active state',async()=>{
 for(let i=0;i<7;i++)await store.put('buyer_google_state','public','batch-'+i,expired);
 const first=await cleanup.run({apply:true,batchSize:2});assert.equal(first.counts.oauthStates,2);
 const results=await Promise.all([cleanup.run({apply:true,batchSize:2}),second.run({apply:true,batchSize:2})]);assert.equal(results.reduce((sum,item)=>sum+item.counts.oauthStates,0),4);assert.equal((await store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='buyer_google_state' AND id LIKE 'batch-%'")).rowCount,1);assert.ok(await store.get('buyer_google_state','public','active'));await cleanup.run({apply:true});
});
test('a locked expired state is skipped rather than blocking a callback or deleting its working row',async()=>{
 await store.put('buyer_google_state','public','locked-expired',expired);const client=await store.pool.connect();try{await client.query('BEGIN');await client.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='buyer_google_state' AND id='locked-expired' FOR UPDATE");const result=await second.run({apply:true});assert.equal(result.counts.oauthStates,0);assert.ok(await store.get('buyer_google_state','public','locked-expired'));}finally{await client.query('ROLLBACK');client.release();}await cleanup.run({apply:true});assert.equal(await store.get('buyer_google_state','public','locked-expired'),null);
});
test('cleanup rejects unbounded or ambiguous controls before touching data',async()=>{
 for(const input of [{apply:'yes'},{batchSize:0},{batchSize:1001},{batchSize:1.5}])await assert.rejects(cleanup.run(input),e=>e.status===400);
});
