import {identifyWebsite as publicIdentify} from '../website-identification.mjs';
import {SharedAdmission} from './admission.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {prepareSupplierSetup} from '../connections/setup.mjs';
import {groupProductOfferings,validateProductGroups} from '../product-groups.mjs';
import {groupServiceOfferings,validateServiceGroups} from '../service-groups.mjs';
import {websiteIdentity} from '../website-identity.mjs';
import {apiUseAuthorization} from '../api-authorization.mjs';
import {approvedUrl} from '../connections/transport.mjs';
import {normalizeSupplierProfile,sameSupplierProfile} from '../supplier-matching.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const platforms=['shopify','woocommerce','bigcommerce','adobe','universal','push_feed','custom'];
const locked=site=>['needs_admin_review','blocked','rejected'].includes(site.assessment?.status);
const researched=site=>site.assessment?.ai?.status==='completed'&&site.assessment.ai.categories?.length;
/** Supplier-owned configuration only. No endpoint is deployed or published here. */
export class SharedWebsiteSetup {
 constructor({store,drafts,accounts,identify=publicIdentify}){Object.assign(this,{store,drafts,accounts,identify});this.admission=new SharedAdmission({store});}
 async update(user,select,operation,{configuration=true}={}){
  if(!user?.id||user.role!=='supplier'||!user.draft_token)throw fail('Supplier sign-in required.',401);
  const id=createHash('sha256').update(user.draft_token).digest('hex');
  return this.store.transaction(async client=>{
   // Match SharedOnboarding.save's lock order to serialize draft/configuration edits.
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['draft:'+id]);
   const row=(await client.query('SELECT * FROM agentibe_onboarding_drafts WHERE id=$1 AND owner_id=$2 FOR UPDATE',[id,user.id])).rows[0];
   if(!row)throw fail('Supplier profile ownership is unavailable.',403);
   const draft=row.data,site=draft.websites.find(select);if(!site?.websiteKey)throw fail('Choose an owned website.',403);
   const before=JSON.stringify(site),result=await operation(site,draft,client);
   if(JSON.stringify(site)===before)return result;
   if(BigInt(row.revision)>=BigInt(Number.MAX_SAFE_INTEGER-1))throw fail('Draft revision requires reconciliation.',409);
   const encoded=JSON.stringify(draft);if(Buffer.byteLength(encoded)>262144)throw fail('Supplier draft exceeds its limit.',413);
   await client.query('UPDATE agentibe_onboarding_drafts SET revision=revision+1,data=$2::json,updated_at=clock_timestamp() WHERE id=$1',[id,encoded]);
   if(!configuration)return result;
   // Disable routing in the same transaction; a fresh test/review is required.
   await client.query('UPDATE agentibe_supplier_connections SET enabled=false,generation=$3 WHERE supplier_id=$1 AND website_id=$2',[user.id,site.id,randomUUID()]);
   await client.query('UPDATE agentibe_supplier_routing SET enabled=false WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1 AND website_id=$2)',[user.id,site.id]);
   await this.accounts.unit(user.id,{writeAccount:true,client},async domain=>{
    const actor={role:'supplier',id:user.id,accountId:user.id};
    for(const website of draft.websites)if(!domain.account(user.id).websites.some(w=>websiteIdentity(w.url).key===website.websiteKey))await domain.addWebsite(user.id,{websiteId:website.id,url:website.url},actor);
    await domain.refreshCategoryCommission(user.id,draft,{role:'integration',id:'shared-website-setup',accountId:user.id});
   });
   return result;
  });
 }
 async identifyPublic(user,input){
  if(!user?.id||user.role!=='supplier'||!user.draft_token)throw fail('Supplier sign-in required.',401);
  if(input?.confirmPublicRead!==true)throw fail('Authorise the public website identification check.');
  const draft=await this.drafts.readOwned(user.draft_token,user.id),site=draft?.websites.find(s=>s.id===input.websiteId);
  if(!site)throw fail('Choose an owned website.',403);
  const lease=await this.admission.acquire('website-identification:global',4,{leaseMs:15000});if(!lease)throw fail('Website identification is busy. Please retry shortly.',429);
  let timer;
  try{
   const key=createHash('sha256').update('website-identification:'+user.id+':'+site.id).digest('hex');
   const slot=await this.store.pool.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '10 seconds') ON CONFLICT(id) DO UPDATE SET count=1,until_at=clock_timestamp()+interval '10 seconds' WHERE agentibe_auth_limits.until_at<=clock_timestamp() RETURNING id",[key]);
   if(!slot.rowCount)throw fail('Wait 10 seconds before repeating this website check.',429);
   const report=await Promise.race([this.identify(site.url),new Promise((_,reject)=>{timer=setTimeout(()=>reject(fail('Website identification timed out. Please retry.',504)),13000);})]);
   return await this.update(user,current=>current.id===site.id&&current.url===site.url,async(current,draft,client)=>{
    await this.admission.assert(lease,{client,lock:true});current.identification=report;return report;
   },{configuration:false});
  }finally{clearTimeout(timer);await this.admission.release(lease);}
 }
 async declare(user,input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw fail('A website declaration is required.');
  const allowed=input.action==='confirm_platform'?['action','websiteId','platform','confirm']:['action','websiteId','platform','confirm','category','productGroupIds','serviceGroupIds'];
  if(!input||Object.keys(input).some(k=>!allowed.includes(k))||input.confirm!==true||!platforms.includes(input.platform))throw fail('Confirm the offering type and supported platform.');
  const confirm=input.action==='confirm_platform',products=validateProductGroups(input.productGroupIds||[]),services=validateServiceGroups(input.serviceGroupIds||[]);
  if(!confirm&&(!['goods','services'].includes(input.category)||input.category==='goods'&&services.length||input.category==='services'&&(products.length||!['universal','push_feed','custom'].includes(input.platform))))throw fail('Choose groups and a platform matching the offering type.');
  return this.update(user,site=>site.id===input.websiteId,async site=>{
   if(locked(site))throw fail('Security concerns require operator review.',403);
   if(confirm){
    if(!researched(site))throw fail('Confirm the offering declaration first.',409);
    if(site.assessment.ai.categories.some(c=>c.category==='services')&&!['universal','push_feed','custom'].includes(input.platform)||site.assessment.ai.categories.some(c=>!['goods','services'].includes(c.category))&&input.platform!=='custom')throw fail('These categories require a mapped service or custom adapter.');
    const changed=site.productSystem!==input.platform;
    if(!changed)return {websiteId:site.id,platform:site.productSystem,configurationChanged:false,researchChanged:false,activated:false};
    site.productSystem=input.platform;delete site.setup;site.progress='company_summary';site.platformConfirmation={platform:input.platform,confirmedBy:user.id,confirmedAt:new Date().toISOString()};
    return {websiteId:site.id,platform:site.productSystem,configurationChanged:true,researchChanged:false,activated:false};
   }
   if(researched(site))throw fail('Research categories are already available; request a correction.',409);
   if(site.declaration?.category===input.category&&site.productSystem===input.platform&&JSON.stringify(site.declaration.productGroupIds||[])===JSON.stringify(products)&&JSON.stringify(site.declaration.serviceGroupIds||[])===JSON.stringify(services))return {websiteId:site.id,declaration:site.declaration,requiresAgreementReview:false,configurationChanged:false,activated:false};
   site.declaration={category:input.category,platform:input.platform,productGroupIds:products,serviceGroupIds:services,status:'supplier_declared',reviewRequired:true,declaredBy:user.id,declaredAt:new Date().toISOString()};
   site.productSystem=input.platform;site.progress='company_summary';delete site.setup;
   site.assessment||={status:'not_assessed',ai:{status:'not_completed',categories:[],claims:[]},notice:'Offering information is supplier-declared and unverified.'};
   return {websiteId:site.id,declaration:site.declaration,requiresAgreementReview:true,configurationChanged:true,activated:false};
  });
 }
 async saveCapabilities(user,input){
  if(!input||Object.keys(input).some(k=>!['action','websiteId','profile','confirm','expectedVersion'].includes(k))||input.confirm!==true||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<0)throw fail('Review and confirm the supplier capability profile.');
  return this.update(user,site=>site.id===input.websiteId,async site=>{
   if(locked(site))throw fail('Resolve the website security review first.',403);
   const config=site.setup?.connectionDraft;if(!config)throw fail('Prepare this website connection before saving capabilities.',409);
   const previous=config.capabilityProfile;
   if((previous?.version||0)!==input.expectedVersion)throw fail('Capability details changed in another session. Reload before saving.',409);
   const profile=normalizeSupplierProfile(input.profile,site.url);
   if(sameSupplierProfile(previous,profile))return {saved:true,unchanged:true,profile:previous,requiresNewTest:false,activated:false};
   if(input.expectedVersion>=Number.MAX_SAFE_INTEGER-1)throw fail('Capability profile requires reconciliation.',409);
   config.capabilityProfile={...profile,version:input.expectedVersion+1,confirmedAt:new Date().toISOString(),confirmedBy:user.id};
   site.progress='connection_prepared';
   return {saved:true,profile:config.capabilityProfile,requiresNewTest:true,activated:false};
  });
 }
 async prepare(user,input){
  if(!input||typeof input.website!=='string')throw fail('Choose an owned website.');
  const key=websiteIdentity(input.website).key;
  return this.update(user,site=>site.websiteKey===key,async(site,draft,client)=>{
   if(locked(site))throw fail('Resolve the website security review first.',403);
   if(site.apiAuthorization?.version!==apiUseAuthorization.version)throw fail('Authorise the stated read-only API use.',403);
   const research=researched(site),categories=research?site.assessment.ai.categories.map(c=>c.category):site.declaration?[site.declaration.category]:[];
   if(!categories.length)throw fail('Confirm this website’s offerings first.',409);
   const productGroupIds=research?groupProductOfferings(site.assessment.ai.claims||[]).map(g=>g.id):site.declaration.productGroupIds||[],serviceGroupIds=research?groupServiceOfferings(site.assessment.ai.claims||[]).map(g=>g.id):site.declaration.serviceGroupIds||[];
   // Configuration cannot silently change the previously confirmed offering/platform.
   if(input.productSystem!==site.productSystem&&!(site.productSystem==='custom'&&input.productSystem==='universal'&&categories.every(c=>['goods','services'].includes(c))))throw fail('Confirm the website platform before changing it.',409);
   const equal=(a,b)=>JSON.stringify([...new Set(a||[])].sort())===JSON.stringify([...new Set(b)].sort());
   if(!equal(input.categories,categories)||!equal(input.productGroupIds,productGroupIds)||!equal(input.serviceGroupIds,serviceGroupIds))throw fail('Configuration categories must match this website’s confirmed offerings.',409);
   if(input.apiBaseUrl&&approvedUrl(input.apiBaseUrl).origin!==approvedUrl(site.url).origin)throw fail('A separate API origin requires operator approval.',403);
   const setup=prepareSupplierSetup({...input,accountId:user.id,website:site.url,name:draft.business.name,supplierCountry:draft.business.supplierCountry,supplierArea:draft.business.supplierArea||'',supplierRegionCode:draft.business.supplierRegionCode,supplierRegionName:draft.business.supplierRegionName,supplierLat:draft.business.supplierLat||undefined,supplierLng:draft.business.supplierLng||undefined,serviceRadiusKm:draft.business.serviceRadiusKm||undefined,categories,productGroupIds,serviceGroupIds});
   if(site.setup?.connectionDraft?.capabilityProfile)setup.connectionDraft.capabilityProfile=site.setup.connectionDraft.capabilityProfile;
   await this.accounts.unit(user.id,{client,withPolicy:true},domain=>domain.requireCommissionAcceptance(user.id,{role:'supplier',id:user.id,accountId:user.id},site.id));
   if(JSON.stringify(site.setup)!==JSON.stringify(setup)){site.setup=setup;site.progress='connection_prepared';}
   return setup;
  });
 }
}
