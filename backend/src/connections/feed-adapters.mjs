import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const fail=(m,status=400)=>Object.assign(Error(m),{status});
const stripHtml=value=>String(value||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,2000);
const short=(value,max=300)=>String(value??'').slice(0,max);
const decimal=value=>/^-?\d+(\.\d+)?$/.test(String(value??'').trim())?String(value).trim():null;
const parse=raw=>{try{return JSON.parse(raw.toString());}catch{throw fail('Invalid feed JSON');}};
// Zero-code platform pairing: WooCommerce and Shopify sign admin-configured
// webhooks with a base64 HMAC-SHA256 over the raw body (the supplier sets the
// secret in Woo, or copies the signing key Shopify shows under its webhook
// list, into the Agentibe credential field). These adapters verify that
// signature and map the platform product payload into the same signed catalog
// event shape the universal feed uses, so apply() stays unchanged.
function platformSignature(raw,header,secret){
 if(typeof secret!=='string'||secret.length<32)throw fail('Feed signing credential is not configured',503);
 const expected=createHmac('sha256',secret).update(raw).digest(),received=Buffer.from(String(header||'').trim(),'base64');
 if(received.length!==32||!timingSafeEqual(expected,received))throw fail('Invalid feed signature',401);
}
const baseOffer=(config,at,id)=>({contract_version:'2.0-draft',supplier_id:config.ownerAccountId,connection_id:config.id,offer_id:id,offering_type:'product',specifications:{},source:{url:'',source_type:'feed_snapshot',retrieved_at:at,observed_at:null},media:[],actions:[],unsupported_filters:['live_stock_and_price'],missing_fields:[]});
function wooOffer(product,config,at){
 const url=short(product.permalink,2000),offer={...baseOffer(config,at,'wc-'+product.id),title:short(product.name),description:stripHtml(product.short_description||product.description),pricing:decimal(product.price)!==null?{model:'fixed',amount:decimal(product.price),currency:config.feedCurrency,unit:'per_unit',tax_included:null,additional_costs:'unknown'}:{model:'unknown',amount:null,currency:config.feedCurrency,unit:'unknown',tax_included:null,additional_costs:'unknown'},actions:[{type:'checkout_handoff',url,requires_buyer_confirmation:true}],product:{product_id:String(product.id),variant_id:null},availability:{kind:'product',status:product.stock_status==='instock'?'in_stock':product.stock_status==='outofstock'?'out_of_stock':product.stock_status==='onbackorder'?'preorder':'unknown',reservation:'not_reserved'}};
 if(product.sku)offer.specifications.sku={value:String(product.sku).slice(0,200),unit:null,status:'supplier_claim',source_url:url};
 offer.media=(Array.isArray(product.images)?product.images:[]).filter(m=>m&&m.src).slice(0,12).map(m=>({type:'image',url:short(m.src,2000),caption:short(m.alt||m.name,300),display_permission:'supplier_authorised'}));
 offer.source.url=url;return offer;
}
function wooEvent(raw,meta,secret,config,at){
 platformSignature(raw,meta.signature,secret);
 const topic=short(meta.topic,60),delivery=short(meta.eventId,80)||createHash('sha256').update(raw).digest('hex').slice(0,20),product=parse(raw);
 if(topic==='product.deleted'){if(!/^\d+$/.test(String(product?.id||'')))throw fail('WooCommerce product identity missing');return {id:'woo-'+delivery,type:'catalog.remove',data:{offer_ids:['wc-'+product.id]}};}
 if(!['product.created','product.updated','product.restored'].includes(topic))throw fail('Unsupported feed topic; configure the product created, updated and deleted webhooks');
 if(!/^\d+$/.test(String(product?.id||'')))throw fail('WooCommerce product identity missing');
 if(product.status&&product.status!=='publish')return {id:'woo-'+delivery,type:'catalog.remove',data:{offer_ids:['wc-'+product.id]}};
 return {id:'woo-'+delivery,type:'catalog.upsert',data:{offers:[wooOffer(product,config,at)]}};
}
function shopifyOffers(product,config,at){
 const variants=(Array.isArray(product.variants)?product.variants:[]).slice(0,50),origin=String(config.baseUrl||'').replace(/\/$/,''),url=origin+'/products/'+encodeURIComponent(short(product.handle,200)),images=(Array.isArray(product.images)?product.images:[]).filter(m=>m&&m.src).slice(0,12).map(m=>({type:'image',url:short(m.src,2000),caption:short(m.alt,300),display_permission:'supplier_authorised'}));
 return variants.map(variant=>{const offer={...baseOffer(config,at,'shop-'+product.id+'-'+variant.id),title:short(product.title)+(variant.title&&variant.title!=='Default Title'?' — '+short(variant.title,120):''),description:stripHtml(product.body_html),pricing:decimal(variant.price)!==null?{model:'fixed',amount:decimal(variant.price),currency:config.feedCurrency,unit:'per_unit',tax_included:null,additional_costs:'unknown'}:{model:'unknown',amount:null,currency:config.feedCurrency,unit:'unknown',tax_included:null,additional_costs:'unknown'},source:{url,source_type:'feed_snapshot',retrieved_at:at,observed_at:null},media:images,actions:[{type:'checkout_handoff',url,requires_buyer_confirmation:true}],product:{product_id:String(product.id),variant_id:String(variant.id)},availability:{kind:'product',status:variant.inventory_management===null||variant.inventory_management===undefined?'unknown':Number(variant.inventory_quantity)>0?'in_stock':'out_of_stock',reservation:'not_reserved'}};
  if(variant.sku)offer.specifications.sku={value:String(variant.sku).slice(0,200),unit:null,status:'supplier_claim',source_url:url};return offer;});
}
function shopifyEvent(raw,meta,secret,config,at){
 platformSignature(raw,meta.signature,secret);
 const topic=short(meta.topic,60),eventId=short(meta.eventId,80)||createHash('sha256').update(raw).digest('hex').slice(0,20),product=parse(raw);
 if(topic==='products/delete'){if(!/^\d+$/.test(String(product?.id||'')))throw fail('Shopify product identity missing');return {id:'shop-'+eventId,type:'catalog.remove',data:{offer_prefix:'shop-'+product.id+'-'}};}
 if(!['products/create','products/update'].includes(topic))throw fail('Unsupported feed topic; configure the products/create, products/update and products/delete webhooks');
 if(!/^\d+$/.test(String(product?.id||'')))throw fail('Shopify product identity missing');
 if(product.status&&product.status!=='active')return {id:'shop-'+eventId,type:'catalog.remove',data:{offer_prefix:'shop-'+product.id+'-'}};
 const offers=shopifyOffers(product,config,at);if(!offers.length)throw fail('Shopify product carries no variants');
 return {id:'shop-'+eventId,type:'catalog.upsert',data:{offers}};
}
export function platformEvent(adapter,raw,meta,secret,config,at){
 if(adapter==='woocommerce')return wooEvent(raw,meta,secret,config,at);
 if(adapter==='shopify')return shopifyEvent(raw,meta,secret,config,at);
 throw fail('Unsupported feed adapter',503);
}
