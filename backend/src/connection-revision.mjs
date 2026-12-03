import {createHash} from 'node:crypto';
export const REVISION_SCHEMA='connection-revision/1';
export const TEST_REPORT_SCHEMA='connection-test-report/1';
export const LIVE_TEST_SUITE='supplier-live-search/1';
export const CONFORMANCE_SUITE='universal-v2-conformance-2026-11-22';
function canonical(value){
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(key=>value[key]!==undefined).map(key=>[key,canonical(value[key])]));
 return value;
}
const digest=value=>createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
export function connectionRevision(site,credentialVersion=null){
 const permissionFingerprint=digest(site.apiAuthorization||null);
 const snapshot={schema:REVISION_SCHEMA,accountId:site.accountId,websiteId:site.id,website:site.url,configuration:site.setup?.connectionDraft||null,installerFamily:site.setup?.installerFamily||null,environment:site.setup?.environment||'legacy_unspecified',declaration:site.declaration||null,permissionFingerprint,credentialVersion};
 return {schema:REVISION_SCHEMA,id:digest(snapshot),permissionFingerprint};
}
export function testObservations(result,{stale=false}={}){
 const state=stale?'stale':result.status==='search_reachable'?(result.sampleCount>0?'passed':'reachable_no_matches'):'failed';
 return {search:{state},offer_lookup:{state:'not_checked'},knowledge:{state:'not_checked'},policies:{state:'not_checked'},checkout_attribution:{state:'not_checked'}};
}
