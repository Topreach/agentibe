import {ConnectionError} from './transport.mjs';
// A03 compatible baseline. Negotiated extensions require a separately verified profile.
export const UNIVERSAL_POLICY=Object.freeze({contractVersion:'2.0-draft',identityHeader:'X-Agentibe-Connection-Id',maxQueryCharacters:200,maxResults:10,maxRequestBytes:16000,legacyResponseMaxOffers:20});
const invalid=message=>{throw new ConnectionError('invalid_request',message);};
export function buildUniversalSearchPayload(request,{maxResults=10,maxRequestBytes=16000}={}){
 if(!Number.isInteger(maxResults)||maxResults<1||!Number.isInteger(maxRequestBytes)||maxRequestBytes<1)invalid('Invalid verified supplier limits');
 if(typeof request.searchPhrase!=='string'||!request.searchPhrase.trim()||request.searchPhrase.length>UNIVERSAL_POLICY.maxQueryCharacters)invalid('Universal search requires a query of 1–200 characters');
 if(request.hardConstraints!==undefined&&(!Array.isArray(request.hardConstraints)||request.hardConstraints.length>30))invalid('Universal search supports at most 30 explicit constraints; refine the request');
 if((request.hardConstraints||[]).some(c=>!c||!['string','object'].includes(typeof c)||(typeof c==='string'?c:String(c.key||c.name||'requirement')).length>100))invalid('Universal constraint names must be 1–100 characters');
 const limit=Math.min(UNIVERSAL_POLICY.maxResults,maxResults);
 const payload={contract_version:UNIVERSAL_POLICY.contractVersion,request_id:crypto.randomUUID(),offering_type:request.category==='services'?'service':'product',query:request.searchPhrase,category_codes:[],context:{currency:request.currency||request.serviceBrief?.budget?.currency||'USD',language:'en',destination:request.destination?.country?{country:request.destination.country,area:request.destination.area||null,point:null}:null},constraints:(request.hardConstraints||[]).slice(0,30).map(c=>({name:typeof c==='string'?c:String(c.key||c.name||'requirement'),operator:'contains',value:typeof c==='string'?c:JSON.stringify(c),unit:null,required:true})),page:{limit,cursor:null}};
 if(Buffer.byteLength(JSON.stringify(payload),'utf8')>Math.min(UNIVERSAL_POLICY.maxRequestBytes,maxRequestBytes))invalid('Universal search exceeds the supported request size; simplify the request');
 return payload;
}
export function canonicalCapabilities(value={}){
 if(!value||typeof value!=='object'||Array.isArray(value))throw new ConnectionError('invalid_response','Invalid capability declaration');
 const pick=(name,legacy)=>{const a=value[name],b=legacy?value[legacy]:undefined;if(a!==undefined&&typeof a!=='boolean'||b!==undefined&&typeof b!=='boolean'||a!==undefined&&b!==undefined&&a!==b)throw new ConnectionError('invalid_response','Invalid or conflicting capability declaration');return a??b??false;};
 return {search:pick('search'),health:pick('health'),offer_lookup:pick('offer_lookup','lookup'),knowledge:pick('knowledge'),policies:pick('policies'),exact_variants:pick('exact_variants'),verified_order_events:pick('verified_order_events','verified_orders')};
}
