import {performance} from 'node:perf_hooks';
import {retrieve,validateRequest} from './engine.mjs';
export const pilotChecks=['search_accuracy','image_rendering','optional_video','evidence_answers','comparison','failure_handling'];
const boundedText=(value,max=500)=>typeof value==='string'&&value.trim()&&value.length<=max;
export function validateProbePlan(plan){
 if(!plan||plan.version!==1||!boundedText(plan.connectionId,80)||!Array.isArray(plan.scenarios)||plan.scenarios.length<1||plan.scenarios.length>5)throw Error('Use a version-1 plan with one connection and 1–5 scenarios.');
 if(!Number.isInteger(plan.samples)||plan.samples<1||plan.samples>3)throw Error('Use 1–3 sequential samples per scenario.');
 for(const scenario of plan.scenarios){if(!boundedText(scenario.name,100)||!scenario.request||typeof scenario.request.searchPhrase!=='string'||!scenario.request.searchPhrase.trim()||scenario.request.searchPhrase.length>500||!Number.isSafeInteger(scenario.request.quantity)||scenario.request.quantity<1||scenario.request.quantity>1000000||!['Single product','Retail','Wholesale'].includes(scenario.request.mode))throw Error('Each scenario needs a name, bounded query, quantity and purchase mode.');validateRequest(scenario.request);}
 return plan;
}
export function connectorCapabilities(type){
 return {type,search:'mapped_read_only',images:'requires_supplier_media_permission',video:({shopify:'mapped_optional',adobe:'mapped_optional',woocommerce:'not_mapped',bigcommerce:'not_mapped','agentify-search':'optional_custom_contract','agentibe-v2':'optional_custom_contract'})[type]||'not_mapped',variantSelection:({shopify:'bounded_variants',woocommerce:'parent_variants_unconfirmed',bigcommerce:'not_mapped',adobe:'configurable_variants_unconfirmed'})[type]||'supplier_contract_dependent',deliveryQuote:'supplier_contract_dependent',notice:'Connector mapping is not proof of support by a particular supplier or live accuracy.'};
}
export async function probeSupplier(driver,plan,{configurationFingerprint,timeoutMs=4000,clock=()=>new Date().toISOString()}={}){
 validateProbePlan(plan);if(!driver?.authorized||driver.id!==plan.connectionId)throw Error('An authorised matching registry connection is required.');
 if(typeof configurationFingerprint!=='string'||!/^[a-f0-9]{64}$/.test(configurationFingerprint))throw Error('Configuration fingerprint required.');
 const scenarios=[];
 for(const scenario of plan.scenarios){const runs=[];for(let sample=0;sample<plan.samples;sample++){
  const start=performance.now();const result=await retrieve(scenario.request,[driver],{timeoutMs});const offers=result.comparisons.flatMap(group=>group.offers);
  // Aggregate observations only. Never include credentials, referral/offer tokens, full descriptions or buyer destinations.
  runs.push({status:result.status,elapsedMs:Math.round(performance.now()-start),connectionStatus:result.attempts[0]?.status||'not_selected',offerCount:offers.length,imageCount:offers.reduce((n,o)=>n+o.media.filter(m=>m.type==='image').length,0),videoCount:offers.reduce((n,o)=>n+o.media.filter(m=>m.type==='video').length,0),sourceCount:offers.filter(o=>o.source?.url&&o.source?.retrievedAt).length,confirmedTotalCount:offers.filter(o=>o.costComparison?.complete).length,unsupportedFilters:[...new Set([...(result.attempts[0]?.unsupportedFilters||[]),...offers.flatMap(o=>o.unsupportedFilters||[])])].filter(v=>typeof v==='string').slice(0,40).map(v=>v.slice(0,100)),coverage:result.attempts[0]?.coverage?{exhaustive:result.attempts[0].coverage.exhaustive===true,hasMore:result.attempts[0].coverage.hasMore===true}:null});
 }const timings=runs.map(r=>r.elapsedMs).sort((a,b)=>a-b);const percentile=p=>timings[Math.max(0,Math.ceil(timings.length*p)-1)];scenarios.push({name:scenario.name,runs,sampleCount:runs.length,p50Ms:percentile(.5),p95Ms:percentile(.95),statisticalWarning:'Small-sample observations, not a global latency guarantee.'});}
 return {version:1,kind:'agentibe_read_only_pilot_probe',connectionId:driver.id,configurationFingerprint,createdAt:clock(),activationPerformed:false,paymentsEnabled:false,scenarioCount:scenarios.length,scenarios,acceptance:{status:'review_required',reviewer:null,reviewedAt:null,checks:Object.fromEntries(pilotChecks.map(key=>[key,{status:'pending',evidenceRef:'',notes:''}]))},notice:'A returned image/video URL has not been browser-tested. Search results, Q&A semantics, equivalent scope and live stock must be checked against supplier evidence. This report does not activate a supplier.'};
}
export function reviewPilotReport(report,{fingerprint,now=Date.now()}={}){
 if(report?.version!==1||report.kind!=='agentibe_read_only_pilot_probe'||!Array.isArray(report.scenarios)||!report.scenarios.length||report.configurationFingerprint!==fingerprint||!/^[a-f0-9]{64}$/.test(fingerprint||''))throw Error('Report configuration does not match the current connection.');
 const acceptance=report.acceptance,at=Date.parse(acceptance?.reviewedAt),created=Date.parse(report.createdAt);
 if(!Number.isFinite(created)||created>now||now-created>7*86400000)throw Error('Repeat the read-only probe; reports are valid for seven days.');
 if(!boundedText(acceptance?.reviewer,200)||!Number.isFinite(at)||at<created||at>now)throw Error('Record the reviewer and a valid review time.');
 const checks=acceptance.checks;if(!checks||Object.keys(checks).some(key=>!pilotChecks.includes(key)))throw Error('Use the six required acceptance checks.');
 for(const key of pilotChecks){const check=checks[key];if(!check||!boundedText(check.evidenceRef,2000)||!boundedText(check.notes,3000)||!(check.status==='passed'||key==='optional_video'&&check.status==='not_applicable'))throw Error('Acceptance evidence is missing or unresolved: '+key);}
 if(!report.scenarios.every(s=>Array.isArray(s.runs)&&s.runs.length>0&&s.runs.every(r=>r.connectionStatus==='success'&&r.offerCount>0)))throw Error('A scenario did not return offers; resolve it and repeat the probe.');
 return {status:'operator_attested',connectionId:report.connectionId,configurationFingerprint:fingerprint,reviewer:acceptance.reviewer,reviewedAt:acceptance.reviewedAt,activationPerformed:false,notice:'Local review completeness checked; evidence authenticity and supplier activation remain the operator responsibility.'};
}
