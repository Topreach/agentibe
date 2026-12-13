import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedExtensionDevices} from '../src/shared/extension-devices.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
import {registryFixture} from './registry-fixture.mjs';
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});await migrateSharedSchema(store);test.after(()=>store.close());
const origin='https://agentibe.example',chrome={extensionId:'a'.repeat(32),extensionOrigin:'chrome-extension://'+'a'.repeat(32)},firefox={extensionId:'agentibe-seller@agentibe.com',extensionOrigin:'moz-extension://12345678-1234-1234-1234-123456789abc'};
async function fixture(){const f=await registryFixture(store),devices=new SharedExtensionDevices({store,auth:f.auth,publicOrigin:origin}),user=await f.auth.user(f.id);return {...f,user,devices};}
test('Chromium and Firefox tokens are one-use paired, hash-only, tenant scoped and revocable across pools',async()=>{
 const f=await fixture(),other=await fixture();
 for(const identity of [chrome,firefox]){
  const code=await f.devices.createPairing(f.user),paired=await f.devices.pair({...identity,code:code.code},randomUUID(),identity.extensionOrigin);
  assert.equal(paired.scope,'seller.alerts.read');assert.equal(paired.token.length,64);
  const saved=(await store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='extension_device' AND tenant_id=$1 AND id=$2",[f.id,paired.id])).rows[0].data;await store.pool.query("INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) SELECT 'extension_device',$1,gen_random_uuid()::text,$2::jsonb FROM generate_series(1,55)",[f.id,JSON.stringify({...saved,revoked:true})]);assert.equal((await f.devices.list(f.user))[0].id,paired.id);
  await assert.rejects(f.devices.pair({...identity,code:code.code},randomUUID(),identity.extensionOrigin),{status:401});
  await assert.rejects(f.devices.alerts(paired.token,'chrome-extension://'+'b'.repeat(32)),{status:403});
  await store.put('supplier_notification',f.id,'notice-'+randomUUID(),{title:'Buyer enquiry',message:'Synthetic request',read:false,createdAt:new Date().toISOString(),privateField:'not-exported'});
  const alerts=await f.devices.alerts(paired.token,identity.extensionOrigin);assert.ok(alerts.notifications.length);assert.ok(!JSON.stringify(alerts).includes('privateField'));
  assert.equal((await other.devices.list(other.user)).length,0);await assert.rejects(other.devices.revoke(other.user,paired.id),{status:404});
  const documents=(await store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain IN('extension_device','extension_device_lookup')")).rows;assert.ok(!JSON.stringify(documents).includes(paired.token));assert.ok(!JSON.stringify(documents).includes(code.code));
  await f.devices.revoke(f.user,paired.id);await assert.rejects(f.devices.alerts(paired.token,identity.extensionOrigin),{status:401});
 }
});
test('pairing races, expiry, password changes and account restrictions fail closed',async()=>{
 const f=await fixture(),code=await f.devices.createPairing(f.user),results=await Promise.allSettled([1,2].map(()=>f.devices.pair({...firefox,code:code.code},randomUUID(),firefox.extensionOrigin)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);const paired=results.find(r=>r.status==='fulfilled').value;
 await store.pool.query('UPDATE agentibe_users SET salt=$2 WHERE id=$1',[f.id,'changed-fixture-salt']);await assert.rejects(f.devices.alerts(paired.token,firefox.extensionOrigin),{status:401});
 const user=await f.auth.user(f.id),expired=await f.devices.createPairing(user);await store.pool.query("UPDATE agentibe_shared_documents SET data=jsonb_set(data,'{expiresAt}','0'::jsonb) WHERE domain='extension_pair' AND data->>'supplierId'=$1",[f.id]);await assert.rejects(f.devices.pair({...chrome,code:expired.code},randomUUID(),chrome.extensionOrigin),{status:401});
 await store.pool.query("UPDATE agentibe_supplier_accounts SET data=jsonb_set(data::jsonb,'{status}','\"suspended\"'::jsonb)::json WHERE id=$1",[f.id]);await assert.rejects(f.devices.createPairing(user),{status:401});
});
test('shared HTTP handles supplier device management and Firefox CORS without a legacy fallback',async()=>{
 const f=await fixture(),services=await createSharedServices({store,keyRing:f.keyRing,publicOrigin:origin,http:f.registry.http,pushEnv:{}}),session=await f.auth.issue(f.user),server=createPreviewServer(services.handlerOptions);server.listen(0,'127.0.0.1');await once(server,'listening');
 const local='http://127.0.0.1:'+server.address().port,headers={'x-forwarded-host':'agentibe.example','x-real-ip':'198.51.100.2'},post=(path,input,extra={})=>fetch(local+path,{method:'POST',headers:{...headers,'Content-Type':'application/json',...extra},body:JSON.stringify(input)});
 try{
  assert.equal((await fetch(local+'/api/devices',{headers})).status,401);
  const cookie='agentibe_supplier_session='+session.token,created=await post('/api/devices/pairing',{}, {cookie,origin});assert.equal(created.status,200);const code=await created.json();
  const preflight=await fetch(local+'/api/devices/pair',{method:'OPTIONS',headers:{...headers,origin:firefox.extensionOrigin}});assert.equal(preflight.status,204);assert.equal(preflight.headers.get('access-control-allow-origin'),firefox.extensionOrigin);
  const paired=await post('/api/devices/pair',{...firefox,code:code.code},{origin:firefox.extensionOrigin});assert.equal(paired.status,200);const device=await paired.json();
  const alerts=await fetch(local+'/api/devices/alerts',{headers:{...headers,origin:firefox.extensionOrigin,Authorization:'Bearer '+device.token}});assert.equal(alerts.status,200);assert.equal((await alerts.json()).scope,'seller.alerts.read');
  const rejected=await fetch(local+'/api/devices/alerts',{headers:{...headers,origin:'https://evil.example',Authorization:'Bearer '+device.token}});assert.equal(rejected.status,403);assert.equal(rejected.headers.get('access-control-allow-origin'),null);
  const listed=await fetch(local+'/api/devices',{headers:{...headers,cookie}});assert.equal((await listed.json()).devices.length,1);
  assert.equal((await post('/api/devices/revoke',{id:device.id},{cookie,origin})).status,200);
  assert.equal((await fetch(local+'/api/devices/alerts',{headers:{...headers,Authorization:'Bearer '+device.token}})).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
