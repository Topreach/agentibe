import {mediaUrl} from '../offer-media.mjs';
import {attachSupplierProfile} from '../supplier-matching.mjs';
import {createExtendedDriver} from './extended-drivers.mjs';
import {createSnapshotDriver} from './snapshot-driver.mjs';
import {validateProductGroups} from '../product-groups.mjs';
import {validateServiceGroups} from '../service-groups.mjs';
import { approvedUrl, createTransport, ConnectionError } from './transport.mjs';
import { validateListing,presentListing } from '../engine.mjs';

const claim=(value,sourceUrl,unit=null)=>({value,unit,status:value===null?'unknown':'supplier_claim',sourceUrl});
const text=value=>String(value??'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").trim();
function amount(value,minor=0){if(!Number.isInteger(minor)||minor<0||minor>6||typeof value!=='string'||!/^\d+(?:\.\d+)?$/.test(value))return null;const n=Number(value);return Number.isFinite(n)&&n<=Number.MAX_SAFE_INTEGER?n/10**minor:null;}
function listing(config,fields){return validateListing({category:'goods',transaction:'buy',supplier:{id:config.id,name:config.name,country:config.supplierCountry,area:config.supplierArea,lat:config.supplierLat??null,lng:config.supplierLng??null,serviceRadiusKm:config.serviceRadiusKm??null},assetLocation:null,media:[],attributes:{},...fields});}
function context(config,request){
  if(!config.categories.includes(request.category))throw new ConnectionError('unsupported','Category is not mapped by this connection');
  if(request.transaction!=='buy'&&config.type!=='agentify-search')throw new ConnectionError('unsupported','This storefront driver supports product purchase only');
  if(!request.searchPhrase||typeof request.searchPhrase!=='string'||request.searchPhrase.length>500)throw new ConnectionError('invalid_request','A bounded product search phrase is required');
}
function unsupported(request){return ['delivery_quote','quantity_reservation',...(request.mode==='Wholesale'?['wholesale_pricing']:[]),...(request.hardConstraints?.length?['unmapped_hard_constraints']:[])];}
function destinationArea(value){if(typeof value==='string')return {area:value.slice(0,200)};if(value&&typeof value==='object')return {country:/^[A-Z]{2}$/.test(value.country||'')?value.country:null,area:typeof value.area==='string'?value.area.slice(0,200):null};return null;}

export function makeDriver(config,options={}){
  return attachSupplierProfile(buildDriver(config,options),config.capabilityProfile);
}
function buildDriver(config,{http,env=process.env,now=()=>new Date().toISOString(),accountAccess,catalog}={}){
  if(!config||typeof config.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(config.id)||typeof config.name!=='string'||!config.name.trim()||!/^[A-Z]{2}$/.test(config.supplierCountry||''))throw new Error('Connection identity and supplier country required');
  if(!['woocommerce','shopify','agentify-search','bigcommerce','adobe','agentibe-v2','webhook-catalog'].includes(config.type))throw new Error('Unsupported connection type');
  if(typeof config.ownerAccountId!=='string'||!config.ownerAccountId.trim())throw new Error('Connection must belong to a supplier account');
  if(config.authorization?.approved!==true||!config.authorization?.evidenceRef||!config.authorization?.approvedBy)throw new Error('Operator-recorded supplier authorization is required');
  if(!Array.isArray(config.categories)||!config.categories.length||config.categories.some(c=>!['goods','vehicle','property','land','services'].includes(c)))throw new Error('Declare supported mapped categories');
  if(!['agentify-search','agentibe-v2','webhook-catalog'].includes(config.type)&&config.categories.some(c=>c!=='goods'))throw new Error('Special assets require a category-mapped standard/custom driver');
  if(config.productGroupIds!==undefined){validateProductGroups(config.productGroupIds);if(config.productGroupIds.length&&!config.categories.includes('goods'))throw Error('Product groups require goods');}
  if(config.serviceGroupIds!==undefined)validateServiceGroups(config.serviceGroupIds);
  if(config.type==='webhook-catalog')return createSnapshotDriver(config,{catalog,now,accountAccess});
  if(['bigcommerce','adobe','agentibe-v2'].includes(config.type))return createExtendedDriver(config,{http,env,now,accountAccess});
  const base=approvedUrl(config.baseUrl);if(base.search)throw new Error('Do not put query parameters or secrets in connection URLs');
  const enabled=config.enabled===true;
  const send=http||createTransport({origin:base.origin});
  const secret=name=>{if(!/^[A-Z][A-Z0-9_]*$/.test(name||'')||!env[name])throw new ConnectionError('unauthorized','Configured supplier credential is unavailable');return env[name];};
  const driver={id:config.id,authorized:enabled,categories:config.categories,serviceGroupIds:config.serviceGroupIds||[],productGroupIds:config.productGroupIds||[],supplierCountry:config.supplierCountry,supplierArea:config.supplierArea||'',supplierLat:config.supplierLat??null,supplierLng:config.supplierLng??null,serviceRadiusKm:config.serviceRadiusKm??null,capabilities:{search:true,writes:false,images:config.mediaDisplayApproved===true,deliveryQuotes:false,wholesale:false}};
  driver.search=async(request,{signal}={})=>{
    if(!enabled)throw new ConnectionError('unauthorized','Connection is disabled');context(config,request);
    if(typeof accountAccess!=='function')throw new ConnectionError('unauthorized','Supplier account policy is not configured');
    const access=await accountAccess(config.ownerAccountId,config.id);
    if(access?.id!==config.ownerAccountId||!(access.status==='active'||access.status==='pilot_read_only'&&access.readOnly===true)||access.connectionAccepted!==true)throw new ConnectionError('unauthorized','Supplier account or connection is not active');
    const pageSize=10;const retrievedAt=now();
    if(config.type==='woocommerce'){
      const url=new URL(base.href.replace(/\/$/,'')+'/wp-json/wc/store/v1/products');
      url.searchParams.set('search',request.searchPhrase);url.searchParams.set('per_page',String(pageSize));url.searchParams.set('page','1');url.searchParams.set('catalog_visibility','search');
      const {data,headers}=await send(url.href,{signal});
      if(!Array.isArray(data)||data.length>pageSize)throw new ConnectionError('invalid_response','Unexpected WooCommerce product response');
      const listings=data.filter(p=>!p.is_password_protected).map(p=>{
        if(!Number.isInteger(p.id)||p.id<1||typeof p.name!=='string')throw new ConnectionError('invalid_response','Product identity is missing');
        const sourceUrl=String(p.permalink||'');const prices=p.prices||{};const variable=p.type==='variable'||p.has_options===true;
        const price=variable?null:amount(prices.price,prices.currency_minor_unit);
        return listing(config,{id:config.id+':'+p.id,title:text(p.name),description:text(p.description||p.short_description).slice(0,20000),price:{amount:price,currency:prices.currency_code||null,basis:'per_unit',additionalCosts:'unknown',isVariantRange:variable},source:{url:sourceUrl,retrievedAt,connectionId:config.id},
          attributes:{sku:claim(p.sku||null,sourceUrl),variant:claim(variable?'Selection required; parent price not a comparable variant':p.variation||null,sourceUrl),stock:claim(typeof p.is_in_stock==='boolean'?p.is_in_stock:null,sourceUrl)},
          media:(p.images||[]).slice(0,6).map(image=>({type:'image',url:image.src,caption:text(image.alt||image.name),origin:'supplier',displayRights:config.mediaDisplayApproved===true})),
          purchaseEligibility:p.is_purchasable===false?'not_purchasable':'not_confirmed',identity:{productId:String(p.id),variantId:p.type==='variation'?String(p.id):null}});
      });
      return {listings,coverage:{page:1,pageSize,hasMore:Number(headers?.['x-wp-totalpages']||0)>1||data.length===pageSize,exhaustive:false},unsupportedFilters:unsupported(request)};
    }
    if(config.type==='shopify'){
      if(!/^\d{4}-(01|04|07|10)$/.test(config.apiVersion||''))throw new Error('Pin a supported Shopify API version');
      const url=new URL(`/api/${config.apiVersion}/graphql.json`,base.origin);
      const token=secret(config.tokenEnv);
      const query='query AgentibeSearch($query:String!,$first:Int!){search(query:$query,first:$first,types:[PRODUCT]){pageInfo{hasNextPage endCursor}nodes{... on Product{id title description onlineStoreUrl images(first:4){nodes{url altText}}media(first:10){pageInfo{hasNextPage}nodes{__typename alt previewImage{url} ... on Video{sources{url mimeType}} ... on ExternalVideo{originUrl host}}}variants(first:10){pageInfo{hasNextPage}nodes{id title sku selectedOptions{name value} image{url altText} availableForSale price{amount currencyCode}}}}}}}';
      const {data}=await send(url.href,{method:'POST',signal,headers:{'Shopify-Storefront-Private-Token':token},body:{query,variables:{query:request.searchPhrase,first:pageSize}}});
      if(data.errors?.length)throw new ConnectionError('invalid_response','Shopify query failed; inspect permitted scopes/schema');
      const results=data.data?.search;if(!Array.isArray(results?.nodes)||results.nodes.length>pageSize)throw new ConnectionError('invalid_response','Unexpected Shopify search response');
      const listings=[];let truncatedVariants=false;
      for(const product of results.nodes){if(!product.id||typeof product.title!=='string')throw new ConnectionError('invalid_response','Product identity missing');const variants=product.variants?.nodes||[];if(!Array.isArray(variants)||variants.length>10)throw new ConnectionError('invalid_response','Variant response exceeds budget');truncatedVariants||=product.variants?.pageInfo?.hasNextPage===true;
        for(const variant of variants){if(typeof variant.id!=='string'||!variant.id)throw new ConnectionError('invalid_response','Variant identity missing');const link=new URL(product.onlineStoreUrl||url.href);if(product.onlineStoreUrl)link.searchParams.set('variant',variant.id.split('/').at(-1));else link.hash='product='+encodeURIComponent(product.id)+'&variant='+encodeURIComponent(variant.id);const sourceUrl=link.href;
          listings.push(listing(config,{id:config.id+':'+variant.id,title:text(product.title)+' — '+text(variant.title),description:text(product.description).slice(0,20000),price:{amount:amount(variant.price?.amount),currency:variant.price?.currencyCode||null,basis:'per_unit',additionalCosts:'unknown'},source:{url:sourceUrl,retrievedAt,connectionId:config.id},identity:{productId:product.id,variantId:variant.id},missingSourceFields:product.onlineStoreUrl?[]:['purchase_page_url'],attributes:{sku:claim(variant.sku||null,sourceUrl),variant:claim(text(variant.title),sourceUrl),selected_options:claim(variant.selectedOptions||null,sourceUrl),availability:claim(typeof variant.availableForSale==='boolean'?variant.availableForSale:null,sourceUrl)},media:[...(variant.image?[variant.image]:[]),...(product.images?.nodes||[])].slice(0,5).map(image=>({type:'image',url:image.url,caption:text(image.altText),origin:'supplier',displayRights:config.mediaDisplayApproved===true})).concat((product.media?.nodes||[]).slice(0,10).flatMap(m=>{const url=m.__typename==='ExternalVideo'?mediaUrl(m.originUrl):m.__typename==='Video'?mediaUrl(m.sources?.find(s=>s.mimeType==='video/mp4')?.url):null;return url?[{type:'video',url,previewUrl:mediaUrl(m.previewImage?.url),caption:text(m.alt),origin:'supplier',displayRights:config.mediaDisplayApproved===true}]:[];})).slice(0,12)}));
        }
      }
      return {listings,coverage:{pageSize,hasMore:results.pageInfo?.hasNextPage===true||truncatedVariants,exhaustive:false,mediaTruncated:results.nodes.some(p=>p.media?.pageInfo?.hasNextPage===true)},unsupportedFilters:unsupported(request)};
    }
    if(typeof config.searchPath!=='string'||!config.searchPath.startsWith('/')||config.searchPath.startsWith('//')||config.searchPath.includes('?'))throw new Error('Configure a same-origin search path');
    const url=new URL(config.searchPath,base.origin);if(url.origin!==base.origin)throw new Error('Search endpoint changed origin');
    const headers=config.tokenEnv?{Authorization:'Bearer '+secret(config.tokenEnv)}:{};
    const {data}=await send(url.href,{method:'POST',signal,headers,body:{contractVersion:'1.0',category:request.category,transaction:request.transaction,query:request.searchPhrase,quantity:request.quantity??null,mode:request.mode??null,destination:destinationArea(request.destination),hardConstraints:request.hardConstraints||[],...(request.category==='services'?{serviceBrief:request.serviceBrief||null}:{}),page:{limit:10,cursor:null}}});
    if(!Array.isArray(data.listings)||data.listings.length>100)throw new ConnectionError('invalid_response','Invalid standard search response');
    const listings=data.listings.map(item=>{if(!item.id||!Array.isArray(item.media||[]))throw new ConnectionError('invalid_response','Listing identity/media is invalid');return validateListing({...item,id:config.id+':'+item.id,supplier:{id:config.id,name:config.name,country:config.supplierCountry,area:config.supplierArea||'',lat:config.supplierLat??null,lng:config.supplierLng??null,serviceRadiusKm:config.serviceRadiusKm??null},source:{...item.source,connectionId:config.id,retrievedAt},media:(item.media||[]).map(media=>({...media,displayRights:config.mediaDisplayApproved===true&&media.displayRights===true}))});});
    if(listings.some(item=>item.category!==request.category||item.transaction!==request.transaction))throw new ConnectionError('invalid_response','Supplier response does not match category/transaction');
    return {listings,coverage:{exhaustive:false,hasMore:data.page?.hasMore===true},unsupportedFilters:Array.isArray(data.unsupportedFilters)?data.unsupportedFilters:[]};
  };
  driver.health=async({signal,includePreview=false,privatePreviewMedia=false}={})=>{try{const result=await driver.search({category:config.categories[0],transaction:'buy',searchPhrase:config.healthQuery||'product'},{signal});return {id:driver.id,status:'search_reachable',sampleCount:result.listings.length,coverage:result.coverage,...(includePreview?{sampleOffers:result.listings.slice(0,3).map(item=>presentListing(privatePreviewMedia?{...item,media:(item.media||[]).map(m=>({...m,displayRights:true}))}:item))}:{}),notVerified:['supplier_identity','location','fulfillment','media_rights','write_capabilities']};}catch(error){return {id:driver.id,status:error.code||'failed'};}};
  return driver;
}

export function loadDrivers(configs,options){
  if(!Array.isArray(configs)||configs.length>100)throw new Error('Expected at most 100 connection records');
  const enabled=configs.filter(config=>config.enabled===true);const ids=new Set();
  return enabled.map(config=>{if(ids.has(config.id))throw new Error('Duplicate supplier connection ID');ids.add(config.id);return makeDriver(config,options);});
}
