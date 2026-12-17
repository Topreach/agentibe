import {createHmac,randomUUID} from 'node:crypto';
import {createTransport} from './connections/transport.mjs';
// Outbound supplier notifications: signed JSON events POSTed to the
// connection's notifyUrl (an approved same-website HTTPS endpoint recorded at
// setup). The same stored connection credential signs both directions — the
// supplier verifies notifications with the secret they provisioned for feed
// pushes. Events carry identifiers only; no buyer personal data is included.
// Delivery is best-effort: failures are retried from the notify outbox on the
// dev runtime and the shared jobs queue on the shared runtime. The dashboard
// remains the authoritative record.
export class SupplierNotifier{
 constructor({send=null,now=()=>Date.now()}={}){this.send=send;this.now=now;}
 async notify(context,type,data){
  const config=context?.config;if(!config?.notifyUrl)return {sent:false,reason:'no_endpoint'};
  const secret=typeof context.secret==='function'?await context.secret(context):context.secret;
  if(typeof secret!=='string'||secret.length<32)return {sent:false,reason:'no_credential'};
  if(typeof type!=='string'||!/^[a-z][a-z0-9_.]{1,40}$/.test(type))throw Object.assign(Error('Invalid notification type'),{status:400});
  const event={id:randomUUID(),version:'1.0',type,at:new Date(this.now()).toISOString(),connectionId:config.id,data:data&&typeof data==='object'?data:{}},raw=JSON.stringify(event);
  if(Buffer.byteLength(raw)>8192)throw Object.assign(Error('Notification event too large'),{status:413});
  const timestamp=String(Math.floor(this.now()/1000)),signature=createHmac('sha256',secret).update(timestamp+'.').update(raw).digest('hex');
  const send=this.send||((url,options)=>createTransport({origin:new URL(config.notifyUrl).origin,timeoutMs:5000})(url,options));
  await send(config.notifyUrl,{method:'POST',headers:{'Content-Type':'application/json','X-Agentibe-Timestamp':timestamp,'X-Agentibe-Signature':signature},body:event});
  return {sent:true};
 }
 // Shared-worker job handler ('supplier_notify' queue). Payload: {connectionId,type,data}.
 handler(){return async(payload,context)=>{
  const row=await this.registry.row(payload.connectionId);
  if(!row?.config?.notifyUrl)return context.commit(async()=>({sent:false,reason:'no_endpoint'}));
  const secret=await this.credentials.read(row.supplier_id,row.website_id,{role:'supplier',id:row.supplier_id,accountId:row.supplier_id});
  const result=await this.notify({config:row.config,secret},payload.type,payload.data);
  if(!result.sent)throw Object.assign(Error('Notification endpoint is not deliverable'),{code:'notify_'+result.reason});
  return context.commit(async()=>result);
 };}
}
