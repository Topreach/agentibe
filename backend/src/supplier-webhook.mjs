import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {normaliseUniversalOffer} from './connections/extended-drivers.mjs';
import {platformEvent} from './connections/feed-adapters.mjs';
import {normaliseSupplierKnowledge} from './supplier-knowledge.mjs';
import {publicStorageError} from './storage-errors.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex'),fail=(m,status=400)=>Object.assign(Error(m),{status});
const searchText=offer=>[offer.offer_id,offer.title,offer.description,offer.product?.product_id,offer.product?.variant_id,offer.service?.service_type,...(Array.isArray(offer.search_keywords)?offer.search_keywords:[])].filter(v=>typeof v==='string').join(' ').toLowerCase().slice(0,20000);
// Signed supplier push feed. The connected website signs each event with its
// stored connection credential using the same HMAC envelope as merchant
// reporting (X-Agentibe-Timestamp + X-Agentibe-Signature over "<ts>.<body>").
// Supported event types:
//   ping             -> feed liveness check; returns stored offer/knowledge counts
//   catalog.upsert   -> data.offers: universal '2.0-draft' offers (<=200/event)
//   catalog.replace  -> data.offers: full replacement of the catalog (<=2000)
//   catalog.remove   -> data.offer_ids: remove pushed offers (<=500)
//   knowledge.set    -> data: universal supplier-knowledge payload
// Every offer/knowledge item is validated at ingest; invalid items reject the
// whole event so a malformed feed can never enter the searchable snapshot.
function verify(raw,{timestamp,signature},secret,now){
 if(typeof secret!=='string'||secret.length<32)throw fail('Catalog feed credential is not configured',503);
 if(!/^\d{10}$/.test(String(timestamp||''))||Math.abs(now/1000-Number(timestamp))>300||!/^[a-f0-9]{64}$/.test(signature||''))throw fail('Invalid catalog signature',401);
 const expected=createHmac('sha256',secret).update(String(timestamp)+'.').update(raw).digest();if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))throw fail('Invalid catalog signature',401);
 try{return JSON.parse(raw);}catch{throw fail('Invalid event JSON');}
}
export class SupplierWebhookService{
 constructor({catalog,connection,secret,now=()=>Date.now(),ttlMs=7*86400000,maxOffers=2000}){Object.assign(this,{catalog,connection,secret,now,ttlMs,maxOffers});}
 async receive(connectionId,raw,{timestamp,signature,topic,eventId}={}){
  if(!Buffer.isBuffer(raw)||!raw.length||raw.length>131072)throw fail('Catalog event exceeds 128 KB',413);
  const context=await this.connection(connectionId);if(!context?.config||context.config.type!=='webhook-catalog')throw fail('Catalog feed not found',404);
  const secret=await this.secret(context),adapter=context.config.feedAdapter||'universal',event=adapter==='universal'?verify(raw,{timestamp,signature},secret,this.now()):platformEvent(adapter,raw,{signature,topic,eventId},secret,context.config,new Date(this.now()).toISOString());
  if(!event||typeof event!=='object'||Array.isArray(event)||!/^[a-zA-Z0-9_-]{1,120}$/.test(event.id||'')||typeof event.type!=='string'||event.type.length>60)throw fail('A signed catalog event requires id and type');
  const digest=hash(raw);
  return this.catalog.transact(async catalog=>{
   const claim=await catalog.claimEvent(connectionId,event.id,digest,this.now());
   if(claim==='conflict')throw fail('Catalog event id conflicts',409);
   if(claim==='duplicate')return {received:true,duplicate:true,type:event.type};
   return {received:true,duplicate:false,type:event.type,...(await this.apply(catalog,context.config,event))};
  });
 }
 async apply(catalog,config,event){
  const at=this.now(),expiresAt=at+this.ttlMs,data=event.data||{};
  if(event.type==='ping')return {offers:await catalog.count(config.id,at),knowledge:!!(await catalog.knowledge(config.id,at))};
  if(event.type==='catalog.upsert'||event.type==='catalog.replace'){const offers=data.offers,bound=event.type==='catalog.replace'?this.maxOffers:200;if(!Array.isArray(offers)||!offers.length||offers.length>bound)throw fail('A bounded offers array is required');
   const iso=new Date(at).toISOString(),entries=offers.map(offer=>{normaliseUniversalOffer(offer,config,iso);if(offer.source?.source_type!=='feed_snapshot')throw fail('Pushed offers must declare source_type feed_snapshot');return {offerId:offer.offer_id,data:offer,searchText:searchText(offer)};});
   if(event.type==='catalog.replace')await catalog.replace(config.id,entries,{at,expiresAt});else await catalog.upsert(config.id,entries,{at,expiresAt});
   const count=await catalog.count(config.id,at);if(count>this.maxOffers)throw fail('Catalog feed exceeds the '+this.maxOffers+'-offer bound',422);
   return {offers:count};
  }
  if(event.type==='catalog.remove'){const ids=data.offer_ids||[],prefix=typeof data.offer_prefix==='string'&&/^[-a-zA-Z0-9_]{1,120}$/.test(data.offer_prefix)?data.offer_prefix:null;if((!ids.length||ids.length>500||ids.some(v=>typeof v!=='string'||!v||v.length>120))&&!prefix)throw fail('Bounded offer_ids are required');await catalog.remove(config.id,ids);if(prefix)await catalog.removePrefix(config.id,prefix);return {removed:ids.length,offers:await catalog.count(config.id,at)};}
  if(event.type==='knowledge.set'){normaliseSupplierKnowledge(data,config,new Date(at).toISOString());await catalog.setKnowledge(config.id,data,{at,expiresAt});return {knowledge:true};}
  throw fail('Unsupported catalog event type');
 }
}
export class SupplierWebhookHttp{
 constructor({service}){this.service=service;}
 async handle(request,response,{json}={}){const path=new URL(request.url,'http://local').pathname;if(!path.startsWith('/api/supplier-webhook/'))return false;try{const id=decodeURIComponent(path.slice('/api/supplier-webhook/'.length));if(!/^[-a-zA-Z0-9_]{1,80}$/.test(id))throw fail('Connection not found.',404);if(request.method!=='POST')throw fail('Use POST.',405);if(!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON required.',415);const parts=[];let size=0;for await(const chunk of request){size+=Buffer.byteLength(chunk);if(size>131072)throw fail('Catalog event exceeds 128 KB.',413);parts.push(Buffer.from(chunk));}json(response,202,await this.service.receive(id,Buffer.concat(parts),{timestamp:request.headers['x-agentibe-timestamp'],signature:request.headers['x-agentibe-signature']||request.headers['x-wc-webhook-signature']||request.headers['x-shopify-hmac-sha256'],topic:request.headers['x-wc-webhook-topic']||request.headers['x-shopify-topic'],eventId:request.headers['x-wc-webhook-delivery-id']||request.headers['x-shopify-webhook-id']}));}catch(cause){const e=publicStorageError(cause);json(response,e.status||503,{error:e.status?e.message:'Catalog feed is temporarily unavailable.'});}return true;}
}
