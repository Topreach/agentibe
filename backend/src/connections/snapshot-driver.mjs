import {normaliseUniversalOffer} from './extended-drivers.mjs';
import {normaliseSupplierKnowledge} from '../supplier-knowledge.mjs';
import {ConnectionError} from './transport.mjs';
import {presentListing} from '../engine.mjs';
// Push-feed driver: the connected website publishes its offers and supplier
// knowledge to Agentibe through the signed webhook; buyers then search the
// stored snapshot. Every listing still passes the same universal contract
// validation and is stamped source_type 'feed_snapshot' with its push time.
export function createSnapshotDriver(config,{catalog,now=()=>new Date().toISOString(),accountAccess}={}){
 if(!catalog||typeof catalog.offers!=='function'||typeof catalog.count!=='function')throw new ConnectionError('invalid_request','A supplier catalog store is required for push-feed connections');
 const access=async()=>{if(!config.enabled||typeof accountAccess!=='function')throw new ConnectionError('unauthorized','Connection disabled');const a=await accountAccess(config.ownerAccountId,config.id);if(a?.id!==config.ownerAccountId||!(a.status==='active'||a.status==='pilot_read_only'&&a.readOnly===true)||!a.connectionAccepted)throw new ConnectionError('unauthorized','Supplier access revoked');};
 const driver={id:config.id,authorized:config.enabled===true,categories:config.categories,supplierCountry:config.supplierCountry,supplierArea:config.supplierArea||'',supplierLat:config.supplierLat??null,supplierLng:config.supplierLng??null,serviceRadiusKm:config.serviceRadiusKm??null,productGroupIds:config.productGroupIds||[],serviceGroupIds:config.serviceGroupIds||[],capabilities:{search:true,writes:false,detailLookup:true,policies:false,knowledge:true}};
 driver.search=async(request,{signal}={})=>{await access();if(!config.categories.includes(request.category)||request.transaction!=='buy'||typeof request.searchPhrase!=='string'||!request.searchPhrase||request.searchPhrase.length>500)throw new ConnectionError('unsupported','Search category, transaction or phrase unsupported');
  const at=now(),entries=await catalog.offers(config.id,Date.parse(at));if(!entries.length)throw new ConnectionError('no_data','The supplier catalog feed has not published offers yet');
  const terms=request.searchPhrase.toLowerCase().split(/[^a-z0-9]+/i).filter(t=>t.length>1);
  const matched=entries.filter(entry=>!terms.length||terms.every(t=>entry.searchText.includes(t))).slice(0,11);
  const listings=matched.slice(0,10).map(e=>normaliseUniversalOffer(e.data,config,at));
  return {listings,pluginVersion:null,coverage:{exhaustive:false,hasMore:matched.length>10,sourceTypes:['feed_snapshot'],snapshot:true},unsupportedFilters:['exact_variant_selection','delivery_quote','quantity_reservation','live_stock_and_price',...(request.mode==='Wholesale'?['wholesale_pricing']:[])]};};
 driver.getOffer=async(offer,{signal}={})=>{await access();const entries=await catalog.offers(config.id,Date.parse(now()));const entry=entries.find(e=>e.data?.offer_id===offer.id.slice(config.id.length+1));if(!entry)throw new ConnectionError('not_found','Offer is no longer in the supplier feed');return normaliseUniversalOffer(entry.data,config,now());};
 driver.knowledge=async({signal}={})=>{await access();const data=await catalog.knowledge(config.id,Date.parse(now()));if(!data)return [];return normaliseSupplierKnowledge(data,config,now());};
 driver.health=async({signal,includePreview=false,privatePreviewMedia=false}={})=>{try{const count=await catalog.count(config.id,Date.parse(now()));if(!count)return {id:config.id,status:'no_data',sampleCount:0};const result=await driver.search({category:config.categories[0],transaction:'buy',searchPhrase:config.healthQuery||' '},{signal});return {id:config.id,status:'search_reachable',sampleCount:count,pluginVersion:null,coverage:result.coverage,...(includePreview?{sampleOffers:result.listings.slice(0,3).map(item=>presentListing(privatePreviewMedia?{...item,media:(item.media||[]).map(m=>({...m,displayRights:true}))}:item))}:{})};}catch(e){return {id:config.id,status:e.code||'failed'};}};return driver;
}
