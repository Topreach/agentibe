import {costComparison} from './offer-costs.mjs';

const text=(value,max=900)=>{if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value))throw Error('Use bounded plain text for matching details.');return value.replace(/\s+/gu,' ').trim();};
const list=(value,max=20)=>{if(value===undefined)return [];if(!Array.isArray(value)||value.length>max)throw Error('Too many matching criteria.');return [...new Set(value.map(v=>text(v,120)).filter(Boolean))];};
const integer=(value,max=1000000)=>{if(value==null)return null;if(!Number.isSafeInteger(value)||value<1||value>max)throw Error('Use a positive whole number for matching limits.');return value;};
const country=value=>{if(typeof value!=='string'||! /^[A-Z]{2}$/.test(value))throw Error('Use a two-letter country code.');return value;};
const norm=value=>String(value).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}+#]+/gu,' ').trim();
export const matchingSource=value=>{try{if(typeof value!=='string'||value.length>2048)return null;const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash?u.href:null;}catch{return null;}};
const profileFields=['capabilities','certifications','qualityStandards','deliveryCountries','serviceCountries','languages','coverageComplete','leadTimeDays','minimumQuantity','maximumQuantity','sourceUrl'];

export function normalizeSupplierProfile(input,website){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!profileFields.includes(k)))throw Error('Choose supported supplier capability fields.');
 const sourceUrl=matchingSource(input.sourceUrl);
 if(!sourceUrl||new URL(sourceUrl).origin!==new URL(website).origin)throw Error('Use an evidence page on the connected HTTPS website.');
 for(const key of ['deliveryCountries','serviceCountries'])if(input[key]!==undefined&&(!Array.isArray(input[key])||input[key].length>100))throw Error('Use up to 100 coverage countries.');
 if(input.coverageComplete!==undefined&&typeof input.coverageComplete!=='boolean')throw Error('Confirm whether the country lists are complete.');
 const profile={capabilities:list(input.capabilities),certifications:list(input.certifications),qualityStandards:list(input.qualityStandards),deliveryCountries:[...new Set((input.deliveryCountries||[]).map(country))],serviceCountries:[...new Set((input.serviceCountries||[]).map(country))],languages:list(input.languages),coverageComplete:input.coverageComplete===true,leadTimeDays:integer(input.leadTimeDays,3650),minimumQuantity:integer(input.minimumQuantity),maximumQuantity:integer(input.maximumQuantity),sourceUrl,status:'supplier_claim'};
 for(const key of ['capabilities','certifications','qualityStandards','deliveryCountries','serviceCountries','languages'])profile[key].sort();
 if(profile.minimumQuantity&&profile.maximumQuantity&&profile.minimumQuantity>profile.maximumQuantity)throw Error('Minimum quantity cannot exceed maximum quantity.');
 return profile;
}
export const sameSupplierProfile=(a,b)=>!!a&&profileFields.every(key=>JSON.stringify(a[key])===JSON.stringify(b[key]));

export function normalizeBuyerRequirements(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['quality','delivery','capabilities','certifications','specifications','destinationCountry','maxLeadTimeDays','budget'].includes(k)))throw Error('Choose supported buyer matching requirements.');
 const result={quality:input.quality?text(input.quality):'',delivery:input.delivery?text(input.delivery):'',capabilities:list(input.capabilities,12),certifications:list(input.certifications,12),destinationCountry:input.destinationCountry?country(input.destinationCountry):null,maxLeadTimeDays:integer(input.maxLeadTimeDays,3650),specifications:[]};
 if(input.specifications!==undefined){if(!Array.isArray(input.specifications)||input.specifications.length>12)throw Error('Use up to twelve exact specifications.');result.specifications=input.specifications.map(item=>{if(!item||Object.keys(item).some(k=>!['field','value'].includes(k)))throw Error('Use specification fields and values.');const field=text(item.field,80);if(!/^[a-z][a-z0-9_]*$/.test(field))throw Error('Use a supported specification field name.');return {field,value:text(item.value,200)};});}
 result.budget=null;
 if(input.budget){const b=input.budget;if(Object.keys(b).some(k=>!['amount','currency','basis'].includes(k))||typeof b.amount!=='number'||!Number.isFinite(b.amount)||b.amount<=0||b.amount>1e12||! /^[A-Z]{3}$/.test(b.currency||'')||!['per_unit','total_sale','per_project','hourly','monthly_subscription','annual_subscription','monthly_rent','annual_rent'].includes(b.basis))throw Error('Confirm the budget amount, currency and price basis.');result.budget={amount:b.amount,currency:b.currency,basis:b.basis};}
 return result;
}

export function supplierRequirementMatch(listing,request){
 const needs=normalizeBuyerRequirements(request.requirements||{}),rows=[];
 let profile=null;
 // Profiles may only be attached by the authorised registry, never trusted from
 // an arbitrary external catalogue payload. The engine receives this separately.
 try{if(listing.agentibeSupplierProfile)profile=normalizeSupplierProfile(Object.fromEntries(profileFields.map(k=>[k,listing.agentibeSupplierProfile[k]])),listing.source?.url||listing.source?.sourceUrl);}catch{}
 const add=(criterion,requested,status,detail,sourceUrl=null)=>rows.push({criterion,requested,status,detail,sourceUrl:matchingSource(sourceUrl),evidenceLevel:sourceUrl?'supplier_claim':'not_established'});
 const fieldEvidence=field=>{const v=listing.attributes?.[field];return v?.status==='supplier_claim'&&v.value!==null&&matchingSource(v.sourceUrl)?v:null;};
 const matchNamed=(criterion,wanted,offered,field)=>{const evidence=fieldEvidence(field),values=evidence?(Array.isArray(evidence.value)?evidence.value:String(evidence.value).split(/[,;]/)):[],key=value=>criterion==='Certification'?norm(value).replaceAll(' ',''):norm(value);for(const name of wanted){const declared=profile&&offered.some(v=>key(v)===key(name)),direct=values.some(v=>key(v)===key(name)),found=declared||direct;add(criterion,name,found?'source_claim_matches':'needs_confirmation',found?'The supplier states this capability; independent verification is not established.':'No matching sourced supplier declaration is available.',direct?evidence.sourceUrl:declared?profile.sourceUrl:null);}};
 matchNamed('Capability',needs.capabilities,[...(profile?.capabilities||[]),...(profile?.languages||[])],'technology_stack');matchNamed('Certification',needs.certifications,profile?.certifications||[],'certifications');
 if(needs.quality){const evidence=fieldEvidence('quality')||fieldEvidence('condition'),found=profile?.qualityStandards.some(v=>norm(v)===norm(needs.quality))||evidence&&norm(evidence.value)===norm(needs.quality);add('Quality requirement',needs.quality,found?'source_claim_matches':'needs_confirmation',found?'A source claim matches the wording; product quality has not been independently verified.':'Quality or condition needs supplier evidence and buyer review.',found?(evidence?.sourceUrl||profile.sourceUrl):null);}
 for(const spec of needs.specifications){const evidence=fieldEvidence(spec.field);add('Specification: '+spec.field,spec.value,!evidence?'needs_confirmation':norm(evidence.value)===norm(spec.value)?'source_claim_matches':'does_not_match',!evidence?'The supplier did not provide a sourced value.':'Compare the supplier-stated value: '+String(evidence.value).slice(0,200),evidence?.sourceUrl);}
 if(needs.destinationCountry){const coverage=request.category==='services'?profile?.serviceCountries:profile?.deliveryCountries,found=coverage?.includes(needs.destinationCountry);add(request.category==='services'?'Service coverage':'Delivery coverage',needs.destinationCountry,found?'source_claim_matches':profile?.coverageComplete?'does_not_match':'needs_confirmation',found?'The supplier lists this destination; final service or delivery terms need confirmation.':profile?.coverageComplete?'The supplier excludes this country from its declared complete coverage.':'Destination coverage has not been established.',profile?.sourceUrl);}
 if(needs.maxLeadTimeDays)add('Lead time',needs.maxLeadTimeDays+' days',!profile?.leadTimeDays?'needs_confirmation':profile.leadTimeDays<=needs.maxLeadTimeDays?'source_claim_matches':'does_not_match',profile?.leadTimeDays?'Supplier-stated lead time: '+profile.leadTimeDays+' days. Confirm stock, quantity and delivery conditions.':'No sourced lead-time declaration is available.',profile?.sourceUrl);
 if(needs.delivery)add('Delivery details',needs.delivery,'needs_confirmation','The supplier must confirm the requested deadline, destination and delivery terms.');
 if(request.quantity&&profile&&(profile.minimumQuantity||profile.maximumQuantity)){const mismatch=profile.minimumQuantity&&request.quantity<profile.minimumQuantity||profile.maximumQuantity&&request.quantity>profile.maximumQuantity;add('Quantity capability',String(request.quantity),mismatch?'does_not_match':'source_claim_matches','Supplier-declared quantity range: '+(profile.minimumQuantity||'not stated')+' to '+(profile.maximumQuantity||'not stated')+'. This is not a stock reservation.',profile.sourceUrl);}
 if(needs.budget){const b=needs.budget,p=listing.price,cost=costComparison(listing,matchingCostRequest(request));let amount=null,basisComparable=false,full=true;
  if(p.currency===b.currency&&p.model!=='starting_at'&&!p.isVariantRange&&p.amount!==null){if(b.basis==='total_sale'&&['per_unit','total_sale'].includes(p.basis)){basisComparable=true;amount=cost.totalConfirmedPrice??cost.subtotal;full=cost.complete;}else if(b.basis===p.basis){basisComparable=true;amount=p.amount;}}
  const status=!basisComparable?'not_comparable':amount===null||!matchingSource(listing.source?.url||listing.source?.sourceUrl)?'needs_confirmation':amount>b.amount?'does_not_match':full?'source_claim_matches':'needs_confirmation';
  add('Budget',b.amount+' '+b.currency+' / '+b.basis,status,!basisComparable?'Currency, pricing basis or quotation terms prevent a direct comparison.':amount===null?'A supplier quotation is required.':!full?'Item subtotal: '+amount+' '+b.currency+'. Shipping, taxes or other charges remain unconfirmed.':'Supplier-stated amount: '+amount+' '+b.currency+'. Check any additional charges.',listing.source?.url||listing.source?.sourceUrl);
 }
 const conflicts=rows.filter(r=>r.status==='does_not_match').length,unconfirmed=rows.filter(r=>['needs_confirmation','not_comparable'].includes(r.status)).length,matched=rows.filter(r=>r.status==='source_claim_matches').length;
 return {status:conflicts?'requirements_not_met':unconfirmed?'needs_confirmation':rows.length?'source_claims_match':'no_extra_requirements',matched,conflicts,unconfirmed,rows,notice:'Matches describe available supplier claims. They do not certify quality, capability, stock or fulfilment. Buyer approval is required for the next action.'};
}

export function matchingCostRequest(request){
 const destinationCountry=request.requirements?.destinationCountry;
 return destinationCountry&&!request.destination?{...request,destination:{country:destinationCountry,area:null}}:request;
}

export function attachSupplierProfile(driver,profile){
 const original=driver.search.bind(driver);return {...driver,search:async(...args)=>{const result=await original(...args),attach=offer=>{const copy={...offer};delete copy.agentibeSupplierProfile;return {...copy,...(profile?{agentibeSupplierProfile:profile}:{})};};return Array.isArray(result)?result.map(attach):{...result,listings:Array.isArray(result?.listings)?result.listings.map(attach):result?.listings};}};
}
