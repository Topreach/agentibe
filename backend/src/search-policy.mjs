export const SEARCH_POLICY=Object.freeze({maximumConnections:100,concurrency:8,deadlineMs:25000,maximumOffersPerConnection:5,shortlistLimit:12,maximumConnectionsPerSupplier:2,globalSupplierConcurrency:64});
export function searchConnectionLimit(value=SEARCH_POLICY.maximumConnections){if(!Number.isInteger(value)||value<1||value>SEARCH_POLICY.maximumConnections)throw Error('Search connection limit must be 1–100.');return value;}
export const platformLimitedAttempt=status=>['not_contacted_deadline','search_deadline','capacity_limited'].includes(status);
const quality=offer=>[offer.requirementMatch?.conflicts||0,(offer.requirementMatch?.rows||[]).filter(row=>row.status==='not_comparable').length,offer.requirementMatch?.unconfirmed||0,-(offer.requirementMatch?.matched||0)];
const qualityCompare=(a,b)=>{const left=quality(a),right=quality(b);return left[0]-right[0]||left[1]-right[1]||left[2]-right[2]||left[3]-right[3];};

// Requirement quality can be compared between buckets; monetary amounts cannot.
// Equal-quality buckets interleave so a currency's nominal amount cannot dominate.
export function shortlistSearchResults(result,{limit=SEARCH_POLICY.shortlistLimit}={}){
 if(!Number.isInteger(limit)||limit<1||limit>12)throw Error('Choose up to twelve shortlisted offers.');
 const groups=result.comparisons||[],seen=new Set(),candidates=[];
 groups.forEach((group,groupIndex)=>group.offers.forEach((offer,withinGroup)=>{
  const identity=JSON.stringify([offer.supplier?.id,offer.id,offer.source?.url]);if(seen.has(identity))return;seen.add(identity);candidates.push({offer,groupIndex,withinGroup});
 }));
 candidates.sort((a,b)=>qualityCompare(a.offer,b.offer)||a.withinGroup-b.withinGroup||a.groupIndex-b.groupIndex);
 const compatible=candidates.filter(item=>(item.offer.requirementMatch?.conflicts||0)===0&&item.offer.serviceMatch?.budget!=='above_stated_budget');
 const suppliers=new Map(),picked=[];
 // Diversify within equal-evidence tiers; weaker matches cannot displace stronger ones.
 const tiers=new Map();for(const candidate of compatible){const key=JSON.stringify(quality(candidate.offer));if(!tiers.has(key))tiers.set(key,[]);tiers.get(key).push(candidate);}
 for(const tier of tiers.values()){
  for(const candidate of tier){const id=candidate.offer.supplier?.id;if(suppliers.has(id))continue;picked.push(candidate);suppliers.set(id,1);if(picked.length===limit)break;}
  if(picked.length<limit)for(const candidate of tier){if(picked.includes(candidate))continue;const id=candidate.offer.supplier?.id;picked.push(candidate);suppliers.set(id,(suppliers.get(id)||0)+1);if(picked.length===limit)break;}
  if(picked.length===limit)break;
 }
 picked.sort((a,b)=>qualityCompare(a.offer,b.offer)||a.withinGroup-b.withinGroup||a.groupIndex-b.groupIndex);
 const selected=new Set(picked.map(item=>item.offer));
 result.selection={limit,candidateOffers:candidates.length,candidateSuppliers:new Set(candidates.map(item=>item.offer.supplier?.id)).size,compatibleOffers:compatible.length,compatibleSuppliers:new Set(compatible.map(item=>item.offer.supplier?.id)).size,excludedConflictingOffers:candidates.length-compatible.length,shownOffers:picked.length,shownSuppliers:suppliers.size,omittedOffers:candidates.length-picked.length,method:'requirements_then_within_group_order_with_supplier_diversity',notice:'Shortlisted from returned eligible offers, not the whole market. Known requirement conflicts are excluded; claims and missing evidence remain explicit. Prices across different currencies, bases or service scopes are not ranked against each other.'};
 result.comparisons=groups.map(group=>({...group,offers:group.offers.filter(offer=>selected.has(offer))})).filter(group=>group.offers.length);
 for(const [index,{offer}] of picked.entries()){offer.shortlistPosition=index+1;offer.shortlistReason='Selected using requirement conflicts, unresolved details and sourced matches, with supplier diversity. Price order applies only within compatible comparison groups.';}
 return result;
}
