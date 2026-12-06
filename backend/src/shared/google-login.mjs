import {createHash} from 'node:crypto';
import {GoogleLogin} from '../google-login.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export class SharedGoogleLogin {
 constructor({store,configuration,auth,buyers,fetchImpl=fetch}){Object.assign(this,{store,configuration,auth,buyers,fetch:fetchImpl});this.sharedState=true;}
 async config(){try{return await this.configuration.google();}catch{throw fail('Google sign-in is temporarily unavailable. Please use email and password.',503);}}
 fingerprint(config){return hash(JSON.stringify([config.clientId,config.clientSecret,config.redirectUri,config.configured,config.revision]));}
 async begin(role,context,origin,address){
  if(role!=='buyer')throw fail('Google sign-in is for buyers only.',403);await this.buyers.limit('google:'+address,'google:'+address);
  if(!context||typeof context!=='object'||Array.isArray(context)||Buffer.byteLength(JSON.stringify(context))>4096)throw fail('Google sign-in context exceeds its limit.');
  const config=await this.config(),now=await this.auth.now(),engine=new GoogleLogin({config:async()=>config,fetchImpl:this.fetch,clock:()=>now}),result=await engine.begin(role,context,origin,address),transaction=engine.pending.get(result.state),id=hash(result.state);
  await this.store.put('buyer_google_state','public',id,{expiresAt:transaction.expires,envelope:this.auth.seal('google-state:'+id,{transaction,fingerprint:this.fingerprint(config)})});return result;
 }
 async complete({state,cookie,code}){
  if(typeof state!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(state)||state!==cookie||typeof code!=='string'||!code||code.length>4096)throw fail('Google sign-in session did not match. Start again.',401);
  const id=hash(state),config=await this.config(),saved=await this.store.transaction(async client=>{
   const row=(await client.query("SELECT data FROM agentibe_shared_documents WHERE domain='buyer_google_state' AND tenant_id='public' AND id=$1 FOR UPDATE",[id])).rows[0],now=await this.auth.now(client);
   if(!row)throw fail('Google sign-in expired. Start again.',401);
   await client.query("DELETE FROM agentibe_shared_documents WHERE domain='buyer_google_state' AND tenant_id='public' AND id=$1",[id]);
   if(!Number.isSafeInteger(row.data.expiresAt)||row.data.expiresAt<=now)return null;return this.auth.open('google-state:'+id,row.data.envelope);
  });
  if(!saved||!config.configured||saved.fingerprint!==this.fingerprint(config)||saved.transaction.role!=='buyer')throw fail('Google sign-in settings changed or expired. Start again.',401);
  const now=await this.auth.now(),engine=new GoogleLogin({config:async()=>config,fetchImpl:this.fetch,clock:()=>now});engine.pending.set(state,saved.transaction);
  try{if(this.fingerprint(await this.config())!==saved.fingerprint)throw Error('settings_changed');const result=await engine.complete({state,cookie,code});if(this.fingerprint(await this.config())!==saved.fingerprint)throw Error('settings_changed');return result;}catch{throw fail('Google sign-in could not complete. Please start again.',401);}
 }
}
