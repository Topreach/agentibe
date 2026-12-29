import {costComparison} from './offer-costs.mjs';
import {SEARCH_POLICY,searchConnectionLimit} from './search-policy.mjs';
import {normalizeBuyerRequirements,supplierRequirementMatch,matchingCostRequest} from './supplier-matching.mjs';
import {mediaUrl} from './offer-media.mjs';
import {normalizeServiceDemand,serviceDemandMatch} from './service-demand.mjs';
import {validateServiceGroups,groupMatches,buildServiceIndex,groupServiceOfferings} from './service-groups.mjs';
import {validateProductGroups,productGroupMatches,buildProductIndex,groupProductOfferings} from './product-groups.mjs';
import { categoryProfile } from './categories.mjs';

const clean = value => typeof value === 'string' ? value.normalize('NFKC').trim().toLowerCase() : '';
const safeLink = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; }
  catch { return null; }
};

const validLat=value=>typeof value==='number'&&Number.isFinite(value)&&value>=-90&&value<=90;
const validLng=value=>typeof value==='number'&&Number.isFinite(value)&&value>=-180&&value<=180;
// Great-circle distance in km (haversine). Only supplier-declared coordinates
// and buyer-provided coordinates are used — no geocoding is inferred.
export function haversineKm(lat1,lng1,lat2,lng2){const rad=Math.PI/180,a=Math.sin((lat2-lat1)*rad/2)**2+Math.cos(lat1*rad)*Math.cos(lat2*rad)*Math.sin((lng2-lng1)*rad/2)**2;return 6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}
export function coordinatesValid(lat,lng){return validLat(lat)&&validLng(lng);}
export function withinRadius(lat,lng,request,serviceRadiusKm){if(!coordinatesValid(lat,lng)||!coordinatesValid(request.searchLat,request.searchLng))return false;const limit=Number.isFinite(serviceRadiusKm)?Math.min(serviceRadiusKm,request.searchRadiusKm||50):(request.searchRadiusKm||50);return haversineKm(request.searchLat,request.searchLng,lat,lng)<=limit;}
export function localMatch(area,lat,lng,request,serviceRadiusKm){return clean(area)===clean(request.searchArea)||withinRadius(lat,lng,request,serviceRadiusKm);}

export function validateRequest(request) {
  if(request.requestedSupplierCount!==undefined&&(!Number.isInteger(request.requestedSupplierCount)||request.requestedSupplierCount<1||request.requestedSupplierCount>1000000))throw Error('Requested supplier count must be a whole number between 1 and 1,000,000. This does not change search capacity.');
  if(request.requirements!==undefined)normalizeBuyerRequirements(request.requirements);
  categoryProfile(request.category);
  normalizeServiceDemand(request);
  if(request.productGroupIds!==undefined){validateProductGroups(request.productGroupIds);if(request.category!=='goods'&&request.productGroupIds.length)throw Error('Product groups apply only to goods');}
  if(request.serviceGroupIds!==undefined){validateServiceGroups(request.serviceGroupIds);if(request.category!=='services'&&request.serviceGroupIds.length)throw Error('Service groups apply only to services');}
  if (!['buy', 'rent', 'lease'].includes(request.transaction)) throw new Error('Clarify buy, rent or lease before comparison.');
  if (!['local', 'foreign', 'global'].includes(request.scope) || !/^[A-Z]{2}$/.test(request.buyerCountry || '')) throw new Error('Supply scope and buyer country.');
  const hasLat=request.searchLat!=null||request.searchLng!=null;
  if(hasLat&&!coordinatesValid(request.searchLat,request.searchLng))throw new Error('Valid buyer latitude and longitude are required together.');
  if(request.searchRadiusKm!=null&&(typeof request.searchRadiusKm!=='number'||!Number.isFinite(request.searchRadiusKm)||request.searchRadiusKm<1||request.searchRadiusKm>500))throw new Error('Search radius must be 1–500 km.');
  if (request.scope === 'local' && !clean(request.searchArea)&&!hasLat) throw new Error('Confirm the local search area.');
  if (request.scope === 'foreign' && !/^[A-Z]{2}$/.test(request.supplierCountry || '')) throw new Error('Choose a supplier country.');
  return request;
}

export function serviceListingGroups(listing){if(Array.isArray(listing.serviceGroupIds)){validateServiceGroups(listing.serviceGroupIds);return listing.serviceGroupIds;}const value=listing.attributes?.service_type?.value;if(typeof value!=='string')return [];return groupServiceOfferings([{field:'service_categories',value,quote:value,sourceUrl:listing.source?.url}]).map(g=>g.id);}

export function productListingGroups(listing){if(Array.isArray(listing.productGroupIds)){validateProductGroups(listing.productGroupIds);return listing.productGroupIds;}const value=listing.attributes?.product_type?.value||listing.title;if(typeof value!=='string')return [];return groupProductOfferings([{field:'product_categories',value,quote:value,sourceUrl:listing.source?.url}]).map(g=>g.id);}

export function validateListing(listing) {
  categoryProfile(listing?.category);
  if (!listing.id || !listing.supplier?.id || !listing.title || !safeLink(listing.source?.url) || !Number.isFinite(Date.parse(listing.source?.retrievedAt))) throw new Error('Listing lacks identity or source evidence.');
  if (!['buy', 'rent', 'lease'].includes(listing.transaction)) throw new Error('Invalid listing transaction.');
  if (!listing.price || !['per_unit', 'total_sale', 'monthly_rent', 'annual_rent', 'per_sqm', 'quote', 'hourly', 'per_project', 'monthly_subscription', 'annual_subscription', 'per_request', 'per_gb', 'per_record', 'per_km', 'per_night'].includes(listing.price.basis)) throw new Error('Explicit price basis required.');
  if(listing.serviceGroupIds!==undefined)validateServiceGroups(listing.serviceGroupIds);
  if(listing.productGroupIds!==undefined)validateProductGroups(listing.productGroupIds);
  const p = listing.price;
  if (p.amount !== null && (typeof p.amount !== 'number' || !Number.isFinite(p.amount) || p.amount < 0)) throw new Error('Invalid source price.');
  if (p.amount !== null && !/^[A-Z]{3}$/.test(p.currency || '')) throw new Error('Price currency required.');
  if (!listing.attributes || typeof listing.attributes !== 'object' || Array.isArray(listing.attributes)) throw new Error('Category attributes required.');
  return listing;
}

export function inSupplierScope(listing, request) {
  if (listing.category !== request.category || listing.transaction !== request.transaction) return false;
  if(request.category==='goods'&&request.productGroupIds?.length&&!productGroupMatches(request.productGroupIds,productListingGroups(listing)))return false;
  if(request.category==='services'&&request.serviceGroupIds?.length&&!groupMatches(request.serviceGroupIds,serviceListingGroups(listing)))return false;
  if (request.scope === 'foreign') return listing.supplier.country === request.supplierCountry;
  if (request.scope === 'global') return true;
  return listing.supplier.country === request.buyerCountry && localMatch(listing.supplier.area,listing.supplier.lat,listing.supplier.lng,request,listing.supplier.serviceRadiusKm);
}

// Origin bucket for global-scope searches: local (same country and area label,
// or within the buyer's stated radius when coordinates are declared), domestic
// (same country, further away), foreign (other country).
export function originGroup(supplier, request) {
  if (supplier?.country === request.buyerCountry) return localMatch(supplier?.area,supplier?.lat,supplier?.lng,request,supplier?.serviceRadiusKm) ? 'local' : 'domestic';
  return 'foreign';
}

export function presentListing(listing) {
  validateListing(listing);
  const profile = categoryProfile(listing.category);
  const rows = profile.fields.map(key => {
    const field = listing.attributes[key];
    return { key, value: field?.value ?? null, unit: field?.unit ?? null, status: field?.status || 'unknown', evidence: field?.sourceUrl ? safeLink(field.sourceUrl) : null };
  });
  const media = (listing.media || []).filter(item => item.displayRights === true && ['image', 'video', 'floor_plan', 'survey', 'document'].includes(item.type) && mediaUrl(item.url))
    .map(item => ({ type: item.type, url: mediaUrl(item.url), previewUrl:mediaUrl(item.previewUrl), caption: item.caption || '', origin: item.origin || 'supplier', factualVerification: 'not_established_by_media' }));
  return {
    id: listing.id, description:listing.description||'', service:listing.service||null, actions:listing.actions||[], unsupportedFilters:listing.unsupportedFilters||[], missingSourceFields:listing.missingSourceFields||[], category: listing.category, originGroup: listing.originGroup||null, distanceKm:listing.distanceKm??null, serviceGroupIds:listing.category==='services'?serviceListingGroups(listing):[], productGroupIds:listing.category==='goods'?productListingGroups(listing):[], title: listing.title, supplier: listing.supplier,
    transaction: listing.transaction, assetLocation: listing.assetLocation ?? null, price: listing.price,
    identity: listing.identity ?? null, availabilityRequiresConfirmation: listing.availabilityRequiresConfirmation===true||['feed_snapshot','cache'].includes(listing.source?.sourceType), purchaseEligibility: listing.purchaseEligibility ?? 'not_confirmed',
    specifications:Object.fromEntries(Object.entries(listing.attributes).filter(([key,value])=>value&&value.status!=='unknown'&&value.value!==null&&safeLink(value.sourceUrl)).slice(0,60).map(([key,value])=>[key,{value:value.value,status:'supplier_claim',sourceUrl:safeLink(value.sourceUrl)}])), source: listing.source, supplierPolicies:listing.supplierPolicies||{}, rows, media, missingFields: rows.filter(row => row.value === null || row.status === 'unknown').map(row => row.key),
    nextAction: profile.next, outgoingActionRequiresApproval: true,
    warning: 'Listing statements are source claims. Photos/video do not verify condition, ownership, legal title or boundaries.'
  };
}

export function comparison(listings, request) {
  request=normalizeServiceDemand(request);
  validateRequest(request);
  const eligible = listings.map(validateListing).filter(listing => inSupplierScope(listing, request));
  const groups = new Map();
  for (const listing of eligible) {
    // A sorting bucket is NOT an assertion of identical assets, units, fees or quality.
    const key = `${listing.price.currency ?? 'unknown'}:${listing.price.basis}${listing.price.model==='starting_at'?':starting_at':''}${listing.category==='services'?':'+(listing.service?.mode||'unknown')+':'+(listing.service?.durationMinutes??'unknown')+':'+JSON.stringify(listing.service?.deliverables||null):''}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(listing);
  }
  return [...groups].map(([priceBasisGroup, group]) => ({
    priceBasisGroup:priceBasisGroup.split(':').slice(0,2).join(':'), scopeGroup:priceBasisGroup, meaning: 'Same currency and nominal price basis; service mode, duration and deliverables are grouped where supplied. Equivalent quality, variants and scope are not established.',
    offers: group.map(listing=>({...presentListing(listing),requirementMatch:supplierRequirementMatch(listing,request),costComparison:costComparison(listing,matchingCostRequest(request)),...(request.category==='services'?{serviceMatch:serviceDemandMatch(listing,request)}:{})})).sort((a,b)=>a.requirementMatch.conflicts-b.requirementMatch.conflicts||a.requirementMatch.unconfirmed-b.requirementMatch.unconfirmed||b.requirementMatch.matched-a.requirementMatch.matched||(a.price.amount??Infinity)-(b.price.amount??Infinity)),
    order: 'Requirement conflicts first, then unresolved requirements and sourced matches; listed amount breaks ties within this price/scope group. This is not a verified quality or best-buy ranking.'
  }));
}

export async function retrieve(request, drivers, { timeoutMs = 4000,maxConnections=SEARCH_POLICY.maximumConnections,concurrency=SEARCH_POLICY.concurrency,deadlineMs=SEARCH_POLICY.deadlineMs } = {}) {
  searchConnectionLimit(maxConnections);
  if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000||!Number.isInteger(concurrency)||concurrency<1||concurrency>8||!Number.isInteger(deadlineMs)||deadlineMs<1||deadlineMs>25000)throw Error('Use bounded supplier deadlines and up to eight concurrent requests.');
  request=normalizeServiceDemand(request);
  validateRequest(request);
  const requested=request.category==='services'?(request.serviceGroupIds||[]):[];
  const requestedProducts=request.category==='goods'?(request.productGroupIds||[]):[];
  const productIndex=buildProductIndex(drivers);
  const index=buildServiceIndex(drivers);
  const indexed=requested.length?[...new Set([...index.values()].flat())].filter(driver=>groupMatches(requested,driver.serviceGroupIds||[])):requestedProducts.length?[...new Set([...productIndex.values()].flat())].filter(driver=>productGroupMatches(requestedProducts,driver.productGroupIds||[])):drivers;
  const eligible = indexed.filter(driver => driver.authorized === true && driver.categories.includes(request.category)
    && (request.scope === 'foreign' ? driver.supplierCountry === request.supplierCountry : request.scope === 'global' ? true : driver.supplierCountry === request.buyerCountry && localMatch(driver.supplierArea,driver.supplierLat,driver.supplierLng,request,driver.serviceRadiusKm)));
  if (!eligible.length) return { status: 'no_connected_sources', productRouting:{requestedGroups:requestedProducts,selectedConnections:[],mode:requestedProducts.length?'confirmed_product_groups':'category_and_location'}, serviceRouting:{requestedGroups:requested,selectedConnections:[],mode:request.serviceInference?'suggested_from_description':requested.length?'confirmed_service_groups':'category_and_location',requiresBuyerReview:!!request.serviceInference}, attempts: [], comparisons: [], message: 'No authorized configured source for this category and supplier scope. No offers were invented.' };
  let truncated = 0;
  if (request.scope === 'global') {
    const rank = driver => ({ local: 0, domestic: 1, foreign: 2 }[originGroup({ country: driver.supplierCountry, area: driver.supplierArea, lat: driver.supplierLat, lng: driver.supplierLng, serviceRadiusKm: driver.serviceRadiusKm }, request)] ?? 2);
    const distance = driver => coordinatesValid(driver.supplierLat, driver.supplierLng) && coordinatesValid(request.searchLat, request.searchLng) ? haversineKm(request.searchLat, request.searchLng, driver.supplierLat, driver.supplierLng) : Number.MAX_SAFE_INTEGER;
    eligible.sort((a, b) => rank(a) - rank(b) || distance(a) - distance(b));
  }
  if(eligible.length>maxConnections){truncated=eligible.length-maxConnections;eligible.length=maxConnections;}
  const deadline=Date.now()+deadlineMs,attempts=new Array(eligible.length);let cursor=0;
  const searchOne=async driver => {
    const remaining=deadline-Date.now();if(remaining<=0)return {driver:driver.id,status:'not_contacted_deadline',listings:[]};
    const timeoutKind=remaining<timeoutMs?'search_deadline':'timeout';
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error(timeoutKind)); }, Math.min(timeoutMs,remaining)); });
      const result = await Promise.race([driver.search(request, { signal: controller.signal }), timeout]);
      const listings = Array.isArray(result) ? result : result?.listings;
      if (!Array.isArray(listings) || listings.length > 100) throw new Error('Invalid supplier response');
      const warnings = [...new Set((Array.isArray(result?.unsupportedFilters) ? result.unsupportedFilters : []).filter(value => typeof value === 'string' && value.length <= 200))].slice(0, 50);
      const checked = listings.map(validateListing).map(listing => ({...listing, originGroup: originGroup(listing.supplier, request), distanceKm:coordinatesValid(listing.supplier?.lat,listing.supplier?.lng)&&coordinatesValid(request.searchLat,request.searchLng)?Math.round(haversineKm(request.searchLat,request.searchLng,listing.supplier.lat,listing.supplier.lng)*10)/10:null, unsupportedFilters: [...new Set([...(Array.isArray(listing.unsupportedFilters) ? listing.unsupportedFilters : []), ...warnings])].filter(value => typeof value === 'string' && value.length <= 200).slice(0, 100)}));
      const ordered=comparison(checked,request).flatMap(group=>group.offers).sort((a,b)=>a.requirementMatch.conflicts-b.requirementMatch.conflicts||a.requirementMatch.unconfirmed-b.requirementMatch.unconfirmed||b.requirementMatch.matched-a.requirementMatch.matched);
      const retained=new Set(ordered.slice(0,SEARCH_POLICY.maximumOffersPerConnection).map(offer=>JSON.stringify([offer.supplier.id,offer.id,offer.source.url])));
      const kept=checked.filter(offer=>retained.has(JSON.stringify([offer.supplier.id,offer.id,offer.source.url]))).slice(0,SEARCH_POLICY.maximumOffersPerConnection);
      const supplied=result?.coverage&&typeof result.coverage==='object'&&!Array.isArray(result.coverage)?result.coverage:{};
      return { driver: driver.id, status: 'success', listings: kept, coverage:{...supplied,exhaustive:false,returnedByAdapter:listings.length,retainedForComparison:kept.length,applicationTruncated:listings.length>kept.length,hasMore:listings.length>kept.length||supplied.hasMore===true}, unsupportedFilters: warnings };
    } catch (error) {
      const allowed=['timeout','unauthorized','rate_limited','invalid_response','blocked_endpoint','redirect_blocked','transport_error','supplier_error','unsupported','invalid_request'];
      return { driver: driver.id, status: ['timeout','search_deadline'].includes(error.message) ? error.message : allowed.includes(error.code) ? error.code : 'failed', listings: [] };
    }
    finally { clearTimeout(timer); }
  };
  await Promise.all(Array.from({length:Math.min(concurrency,eligible.length)},async()=>{while(cursor<eligible.length){const index=cursor++;attempts[index]=await searchOne(eligible[index]);}}));
  const successes = attempts.filter(attempt => attempt.status === 'success');
  const comparisons = comparison(successes.flatMap(attempt => attempt.listings), request);
  return {
    productRouting:{requestedGroups:requestedProducts,selectedConnections:eligible.map(d=>d.id),mode:requestedProducts.length?'confirmed_product_groups':'category_and_location'},
    serviceRouting:{requestedGroups:requested,selectedConnections:eligible.map(d=>d.id),mode:request.serviceInference?'suggested_from_description':requested.length?'confirmed_service_groups':'category_and_location',requiresBuyerReview:!!request.serviceInference},
    status: !successes.length ? 'failed' : successes.length < attempts.length ? 'partial' : comparisons.length ? 'completed' : 'no_match',
    attempts: attempts.map(({ driver, status, coverage, unsupportedFilters }) => ({ driver, status, ...(status==='success'?{coverage,unsupportedFilters}:{}) })), comparisons,
    searchCoverage:{maximumConnections:maxConnections,selectedConnections:eligible.length,attemptedConnections:attempts.filter(a=>a.status!=='not_contacted_deadline').length,respondedConnections:successes.length,notAttemptedConnections:attempts.filter(a=>a.status==='not_contacted_deadline').length,omittedConnections:truncated,concurrency,deadlineMs,exhaustive:false},
    scopeNotice: (request.scope === 'global'
      ? 'Local, domestic and worldwide connected suppliers are eligible for this search — each returned offer is labelled by its supplier origin. ' + (truncated ? truncated + ' further connected suppliers were not contacted; local and domestic suppliers were prioritised. ' : '')
      : 'Only configured authorized suppliers were searched. ')
      + (coordinatesValid(request.searchLat,request.searchLng)
        ? 'Local matching uses the buyer-provided coordinates: suppliers within '+(request.searchRadiusKm||50)+' km by declared location count as local alongside the area label. Distances are approximate straight-line estimates, not travel or delivery guarantees.'
        : 'Local area uses an exact normalized label in this foundation, not a radius or Maps calculation.')
  };
}
