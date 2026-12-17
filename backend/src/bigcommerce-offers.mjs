import {validateListing} from './engine.mjs';
import {approvedUrl,ConnectionError} from './connections/transport.mjs';
import {bigcommerceProductMedia} from './bigcommerce-media.mjs';
export const BIGCOMMERCE_FIELDS='entityId name path description sku isPriceHidden prices{price{value currencyCode}}defaultImage{url(width:640) altText}images(first:4){pageInfo{hasNextPage}edges{node{url(width:640) altText}}}videos(first:4){pageInfo{hasNextPage}edges{node{title url}}}variants(first:5){pageInfo{hasNextPage}edges{node{entityId sku isPurchasable prices{price{value currencyCode}}defaultImage{url(width:640) altText}}}}';
const bad=message=>{throw new ConnectionError('invalid_response',message);};
const clean=value=>String(value??'').replace(/<[^>]*>/g,'').trim().slice(0,20000);
export function bigcommerceOffers(item,config,at){
 if(!Number.isSafeInteger(item?.entityId)||item.entityId<1||typeof item.name!=='string'||!item.name.trim())bad('Catalogue product identity missing');
 const source=approvedUrl(new URL(item.path,config.baseUrl).href);if(source.origin!==new URL(config.baseUrl).origin||typeof item.path!=='string'||!item.path.startsWith('/'))bad('Product URL invalid');
 const edges=item.variants?.edges;if(edges!==undefined&&(!Array.isArray(edges)||edges.length>5))bad('Bounded variant response required');
 if(edges?.some(e=>!e?.node))bad('Variant identity missing');
 const variants=edges?.length?edges.map(e=>e?.node):[null],seen=new Set();
 return variants.map(variant=>{
  if(variant&&(!Number.isSafeInteger(variant.entityId)||variant.entityId<1||seen.has(variant.entityId)))bad('Variant identity missing or repeated');if(variant)seen.add(variant.entityId);
  const raw=variant?.prices?.price,amount=raw?.value;
  if(amount!=null&&(typeof amount!=='number'||!Number.isFinite(amount)||amount<0))bad('Invalid variant price');
  const known=!!variant&&item.isPriceHidden===false&&amount!=null;
  const claim=value=>({value:value??null,status:value==null?'unknown':'supplier_claim',sourceUrl:source.href});
  return validateListing({id:config.id+':'+item.entityId+(variant?':'+variant.entityId:''),title:clean(item.name)+(variant?.sku?' — '+clean(variant.sku):''),description:clean(item.description),category:'goods',transaction:'buy',supplier:{id:config.id,name:config.name,country:config.supplierCountry,area:config.supplierArea||'',lat:config.supplierLat??null,lng:config.supplierLng??null,serviceRadiusKm:config.serviceRadiusKm??null},identity:{productId:String(item.entityId),variantId:variant?String(variant.entityId):null},price:{amount:known?amount:null,currency:known?raw.currencyCode:item.prices?.price?.currencyCode||null,basis:'per_unit',additionalCosts:'unknown',isVariantRange:!variant},source:{url:source.href,retrievedAt:at,connectionId:config.id},attributes:{sku:claim(variant?.sku||item.sku||null),description:claim(clean(item.description)),stock:claim(null),availability:claim(typeof variant?.isPurchasable==='boolean'?variant.isPurchasable:null),variant:claim(variant?String(variant.entityId):'Choose a variant'),selected_options:claim(null)},missingSourceFields:['variant_option_labels','selected_variant_checkout','shipping_quote'],media:bigcommerceProductMedia(variant?.defaultImage?{...item,defaultImage:variant.defaultImage}:item,config.mediaDisplayApproved)});
 });
}
