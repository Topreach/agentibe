import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {Readable} from 'node:stream';
import {AdminConfiguration} from '../src/admin-configuration.mjs';
import {paystackReceipt,handlePaystackWebhook} from '../src/paystack-settings.mjs';
const actor={id:'test-admin',role:'admin'},key='sk_'+'test_'+'a'.repeat(32),signing='whsec_'+'b'.repeat(32);
const save={action:'save_paystack',expectedRevision:0,mode:'test',secretKey:key,webhookSecret:signing};
test('Paystack settings encrypt secrets, redact snapshots, preserve blanks and reset on mode changes',async()=>{
 const config=new AdminConfiguration({file:':memory:'});try{
  await assert.rejects(config.act(save,{id:'outsider',role:'supplier'}),/Admin permission/);
  await config.act(save,actor);const snapshot=config.snapshot(actor).paystack;assert.equal(snapshot.secretStored,true);assert.equal(snapshot.collectionEnabled,false);assert.ok(!JSON.stringify(snapshot).includes(key));assert.ok(!JSON.stringify(snapshot).includes(signing));
  const row=config.db.prepare("SELECT * FROM admin_configuration WHERE id='paystack'").get();assert.ok(!JSON.stringify(row).includes(key));
  await config.act({...save,expectedRevision:1,secretKey:'',webhookSecret:''},actor);assert.equal(config.read('paystack').secret.secretKey,key);
  await assert.rejects(config.act(save,actor),/another session/);
  await config.act({action:'save_paystack',expectedRevision:2,mode:'live'},actor);assert.equal(config.snapshot(actor).paystack.secretStored,false);
  await assert.rejects(config.act({...save,expectedRevision:3,mode:'live'},actor),/matching/);
 }finally{config.close();}
});
test('read-only verification uses fixed Paystack endpoint and never returns provider identities',async()=>{
 let call;const config=new AdminConfiguration({file:':memory:',paystackFetch:async(url,options)=>{call={url,options};return {ok:true,json:async()=>({status:true,data:[{balance:123456,currency:'NGN',privateAccount:'must-not-appear'}]})};}});
 try{await config.act(save,actor);await config.act({action:'verify_paystack',expectedRevision:1},actor);assert.equal(call.url,'https://api.paystack.co/balance');assert.equal(call.options.method,'GET');assert.equal(call.options.redirect,'error');const snapshot=config.snapshot(actor);assert.equal(snapshot.paystack.verification.status,'verified');assert.ok(!JSON.stringify(snapshot).includes('must-not-appear'));assert.ok(!JSON.stringify(snapshot).includes(key));}finally{config.close();}
});
test('timestamped webhooks reject tampering, expiry, mode mismatch and legacy downgrade',()=>{
 const now=Date.now(),timestamp=String(Math.floor(now/1000)),raw=Buffer.from(JSON.stringify({event:'charge.success',data:{domain:'test',email:'not-stored@example.com'}}));
 const signature='t='+timestamp+',v1=whk_fixture:'+createHmac('sha512',signing).update(timestamp+'.').update(raw).digest('hex');
 const saved={data:{mode:'test'},secret:{secretKey:key,webhookSecret:signing}};
 const receipt=paystackReceipt(raw,{'paystack-signature':signature},saved,{now});assert.equal(receipt.eventType,'charge.success');assert.ok(!JSON.stringify(receipt).includes('not-stored'));assert.equal(receipt.processing,'configuration_receipt_only');
 assert.throws(()=>paystackReceipt(Buffer.from('{}'),{'paystack-signature':signature},saved,{now}),/signature/);
 assert.throws(()=>paystackReceipt(raw,{'paystack-signature':signature},saved,{now:now+400000}),/expired/);
 assert.throws(()=>paystackReceipt(raw,{'x-paystack-signature':createHmac('sha512',key).update(raw).digest('hex')},saved,{now}),/timestamped/);
 assert.throws(()=>paystackReceipt(raw,{'paystack-signature':signature},{...saved,data:{mode:'live'}},{now}),/mode mismatch/);
});
test('legacy signatures work only without signing-secret configuration and webhook saves bounded receipts once',async()=>{
 const config=new AdminConfiguration({file:':memory:'});try{
  await config.act({...save,webhookSecret:''},actor);
  const raw=Buffer.from('{"event":"ping","data":{}}'),headers={'content-type':'application/json','x-paystack-signature':createHmac('sha512',key).update(raw).digest('hex')};
  const send=async()=>{const req=Readable.from([raw]);Object.assign(req,{url:'/api/billing/paystack/webhook',method:'POST',headers});let result;await handlePaystackWebhook(req,{}, {configuration:config,json:(_,status,data)=>{result={status,data};}});return result;};
  assert.equal((await send()).status,200);const revision=config.snapshot(actor).paystack.revision;assert.equal((await send()).status,200);assert.equal(config.snapshot(actor).paystack.revision,revision);assert.equal(config.snapshot(actor).paystack.webhook.status,'signature_verified');assert.equal(config.snapshot(actor).paystack.collectionEnabled,false);
 }finally{config.close();}
});
