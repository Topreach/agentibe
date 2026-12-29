import {assertSupplierRegistrationAllowed} from './supplier-lifecycle.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {makeDriver} from '../connections/drivers.mjs';
import {approvedUrl} from '../connections/transport.mjs';
import {connectionRevision} from '../connection-revision.mjs';
import {apiUseAuthorization} from '../api-authorization.mjs';
import {routingGroups,coordinateBox} from '../supplier-routing.mjs';
import {validateRequest} from '../engine.mjs';
import {SharedNotifications} from './notifications.mjs';
import {isStorageFailure} from '../storage-errors.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const identity=value=>{if(typeof value!=='string'||!/^[-a-zA-Z0-9_:.]{1,160}$/.test(value))throw fail('Invalid supplier connection identity.');return value;};
const text=(value,max=3000)=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw fail('Connection evidence or query is required.');return value.trim();};
const normal=value=>String(value||'').normalize('NFKC').trim().toLowerCase();
const encoded=value=>{const result=JSON.stringify(value);if(Buffer.byteLength(result)>262144)throw fail('Connection report exceeds its limit.',413);return result;};
export const REGISTRY_SCHEMA=`
CREATE TABLE IF NOT EXISTS agentibe_connection_test_leases(supplier_id TEXT NOT NULL,website_id TEXT NOT NULL,token UUID NOT NULL,expires_at TIMESTAMPTZ NOT NULL,PRIMARY KEY(supplier_id,website_id));
CREATE TABLE IF NOT EXISTS agentibe_connection_tests(id UUID PRIMARY KEY,supplier_id TEXT NOT NULL,website_id TEXT NOT NULL,revision TEXT NOT NULL,status TEXT NOT NULL,data JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
CREATE INDEX IF NOT EXISTS agentibe_connection_tests_current ON agentibe_connection_tests(supplier_id,website_id,revision,created_at DESC);
CREATE TABLE IF NOT EXISTS agentibe_supplier_connections(
 id TEXT PRIMARY KEY,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),website_id TEXT NOT NULL,account_website_id TEXT NOT NULL,
 enabled BOOLEAN NOT NULL,revision TEXT NOT NULL,generation UUID NOT NULL,config JSON NOT NULL,approved_by TEXT NOT NULL,evidence TEXT NOT NULL,published_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp());
CREATE UNIQUE INDEX IF NOT EXISTS agentibe_supplier_connections_active_site ON agentibe_supplier_connections(supplier_id,website_id) WHERE enabled;
CREATE TABLE IF NOT EXISTS agentibe_supplier_routing(
 connection_id TEXT NOT NULL REFERENCES agentibe_supplier_connections(id),category TEXT NOT NULL,group_id TEXT NOT NULL,country TEXT NOT NULL,area TEXT NOT NULL,enabled BOOLEAN NOT NULL,lat DOUBLE PRECISION,lng DOUBLE PRECISION,
 PRIMARY KEY(connection_id,category,group_id));
ALTER TABLE agentibe_supplier_routing ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE agentibe_supplier_routing ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
CREATE INDEX IF NOT EXISTS agentibe_supplier_routing_local ON agentibe_supplier_routing(enabled,country,category,area,group_id,connection_id);
CREATE INDEX IF NOT EXISTS agentibe_supplier_routing_foreign ON agentibe_supplier_routing(enabled,country,category,group_id,connection_id);
CREATE INDEX IF NOT EXISTS agentibe_supplier_routing_local_window ON agentibe_supplier_routing(enabled,country,category,area,connection_id);
CREATE INDEX IF NOT EXISTS agentibe_supplier_routing_foreign_window ON agentibe_supplier_routing(enabled,country,category,connection_id);
CREATE INDEX IF NOT EXISTS agentibe_supplier_routing_geo ON agentibe_supplier_routing(enabled,category,lat,lng);
CREATE TABLE IF NOT EXISTS agentibe_connection_health(
 id TEXT PRIMARY KEY REFERENCES agentibe_supplier_connections(id),revision TEXT NOT NULL,state TEXT NOT NULL,code TEXT NOT NULL,failures INTEGER NOT NULL,
 observed_at TIMESTAMPTZ NOT NULL,last_success TIMESTAMPTZ,paused_until TIMESTAMPTZ);
`;
export async function migrateSharedRegistry(store){await store.migrate();return store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-registry-schema-v1'))");await client.query(REGISTRY_SCHEMA);});}
export class SharedRegistry {
  constructor({store,accounts,auth,drafts,credentials,driverFactory=makeDriver,http,deadlineMs=4000,verifyAttribution=null,healthRetryMs=300000,catalog=null}){
    if(!store||!accounts||!auth||!drafts||!credentials||!Number.isInteger(deadlineMs)||deadlineMs<100||deadlineMs>10000||!Number.isInteger(healthRetryMs)||healthRetryMs<100||healthRetryMs>1800000)throw fail('Valid shared registry services and deadlines are required.');
    Object.assign(this,{store,accounts,auth,drafts,credentials,driverFactory,http,deadlineMs,verifyAttribution,healthRetryMs,catalog});this.notices=new SharedNotifications(store);
  }
  async migrate(){return migrateSharedRegistry(this.store);}
  actor(supplierId){return {id:'supplier-connection-service',role:'integration',accountId:supplierId};}
  async snapshot(supplierId,websiteId,{client=null}={}){
    const database=client||this.store.pool;
    identity(supplierId);identity(websiteId);
    const user=await this.auth.user(supplierId,{client:database});if(!user?.draft_token)throw fail('Supplier account not found.',404);
    const draftId=hash(user.draft_token),draft=(await database.query('SELECT data FROM agentibe_onboarding_drafts WHERE id=$1 AND owner_id=$2',[draftId,supplierId])).rows[0]?.data;
    const site=draft?.websites.find(value=>value.id===websiteId);if(!site?.setup?.connectionDraft)throw fail('Prepare this owned website connection first.',409);
    if(site.apiAuthorization?.version!==apiUseAuthorization.version)throw fail('Authorise the stated read-only API use for this website.',403);
    if(['needs_admin_review','blocked','rejected'].includes(site.assessment?.status))throw fail('Resolve the website security review before connecting.',403);
    await assertSupplierRegistrationAllowed(database,user.email,[site.url],{lock:false});
    const config=site.setup.connectionDraft;
    if(config.ownerAccountId!==supplierId||approvedUrl(config.baseUrl).origin!==approvedUrl(site.url).origin)throw fail('Website and connection ownership do not match.',403);
    if(!Array.isArray(config.categories)||!config.categories.length||config.categories.length>8||config.categories.some(value=>!['goods','services','vehicle','property','land'].includes(value)))throw fail('Confirmed connection categories are required.');
    if(!/^[A-Z]{2}$/.test(config.supplierCountry||'')||typeof config.supplierArea!=='string'||config.supplierArea.length>200)throw fail('Confirm the supplier country and service area.');
    if(config.supplierLat!==undefined||config.supplierLng!==undefined){if(typeof config.supplierLat!=='number'||!Number.isFinite(config.supplierLat)||config.supplierLat<-90||config.supplierLat>90||typeof config.supplierLng!=='number'||!Number.isFinite(config.supplierLng)||config.supplierLng<-180||config.supplierLng>180)throw fail('Supplier latitude and longitude are required together in valid ranges.');}
    const meta=await this.credentials.meta(supplierId,websiteId,this.actor(supplierId),{client:database});
    if(config.tokenEnv&&!meta.stored)throw fail('Store this website’s dedicated read-only credential.',409);
    return {user,draftId,site,config,meta,revision:connectionRevision({...site,accountId:supplierId},meta.version).id};
  }
  async createDriver(snapshot,config,accountAccess){
    const secret=config.tokenEnv?await this.credentials.read(config.ownerAccountId,snapshot.site.id,this.actor(config.ownerAccountId),{expectedVersion:snapshot.meta.version}):null;
    return this.driverFactory(config,{http:this.http,env:config.tokenEnv?{[config.tokenEnv]:secret}:{},accountAccess,catalog:this.catalog});
  }
  async runTest(supplierId,websiteId,{query,confirmReadOnly,previewMedia=false},actor){
    if(actor?.role!=='supplier'||actor.accountId!==supplierId||!actor.id)throw fail('Supplier access denied.',403);
    if(confirmReadOnly!==true)throw fail('Confirm the read-only connection test.');query=text(query,200);
    const snapshot=await this.snapshot(supplierId,websiteId),lease=randomUUID(),id=randomUUID();
    const reserved=await this.store.pool.query("INSERT INTO agentibe_connection_test_leases(supplier_id,website_id,token,expires_at) VALUES($1,$2,$3,clock_timestamp()+interval '15 seconds') ON CONFLICT(supplier_id,website_id) DO UPDATE SET token=excluded.token,expires_at=excluded.expires_at WHERE agentibe_connection_test_leases.expires_at<=clock_timestamp() RETURNING token",[supplierId,websiteId,lease]);
    if(!reserved.rowCount)throw fail('A connection test is already running or was just completed. Retry shortly.',429);
    const initial={id,websiteId,revision:snapshot.revision,status:'running',activation:'not_activated'};
    const startedAt=(await this.store.pool.query("INSERT INTO agentibe_connection_tests(id,supplier_id,website_id,revision,status,data) VALUES($1,$2,$3,$4,'running',$5::jsonb) RETURNING created_at",[id,supplierId,websiteId,snapshot.revision,encoded(initial)])).rows[0].created_at;
    let timer,report,platformFailure=false;
    try{
      const controller=new AbortController(),config={...snapshot.config,healthQuery:query,enabled:true,mediaDisplayApproved:false,authorization:{approved:true,approvedBy:actor.id,evidenceRef:'supplier-authorised-read-only-test'}};
      let driver;
      try{driver=await this.createDriver(snapshot,config,async()=>({id:supplierId,status:'active',connectionAccepted:true}));}catch(error){platformFailure=true;throw error;}
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(fail('Connection test timed out.',504));},this.deadlineMs);});
      report=await Promise.race([driver.health({signal:controller.signal,includePreview:true,privatePreviewMedia:previewMedia===true}),timeout]);
    }catch(error){
      if(isStorageFailure(error))throw error;
      report={status:platformFailure?'configuration_unavailable':error.status===504?'timeout':'failed',sampleCount:0};
    }finally{clearTimeout(timer);}
    let latest;
    try{latest=await this.snapshot(supplierId,websiteId);}catch(error){if(isStorageFailure(error))throw error;latest=null;}
    const passed=latest?.revision===snapshot.revision&&report?.status==='search_reachable'&&Number.isInteger(report.sampleCount)&&report.sampleCount>0;
    let status=latest?.revision!==snapshot.revision?'configuration_changed':passed?'passed':report?.status==='search_reachable'?'no_matches':'failed';
    let data={...initial,status,report};
    try{encoded(data);}catch{status='failed';report={status:'invalid_response',sampleCount:0};data={...initial,status,report};}
    await this.store.transaction(async client=>{
      const active=(await client.query('SELECT 1 FROM agentibe_connection_test_leases WHERE supplier_id=$1 AND website_id=$2 AND token=$3 AND expires_at>clock_timestamp() FOR UPDATE',[supplierId,websiteId,lease])).rowCount;
      if(!active)throw fail('Connection test lease expired. Run a new test.',409);
      await client.query('UPDATE agentibe_connection_tests SET status=$2,data=$3::jsonb WHERE id=$1',[id,status,encoded(data)]);
      await this.notices.schedule(supplierId,'test-'+id,{title:status==='passed'?'Catalogue connection test passed':'Catalogue connection test needs attention',message:status==='passed'?'A matching result was returned. Automatic connection checks run next.':'Review this website’s test result and connection settings.',websiteId},{client});
    });
    if(!platformFailure&&latest?.revision===snapshot.revision){const published=await this.row(snapshot.config.id);if(published?.revision===snapshot.revision)await this.observe(published,report.status==='search_reachable'?'search_reachable':report.status,startedAt);}
    return data;
  }
  async autoActivate(supplierId,websiteId,{operatorResume=false}={}){
    const snapshot=await this.snapshot(supplierId,websiteId),actor={id:'automatic-connection-check',role:'admin'};
    const review=(await this.store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='supplier_review_request' AND tenant_id=$1 AND id=$2",[supplierId,websiteId])).rows[0];if(review?.data.status==='paused'&&!operatorResume)throw fail('This website was paused by administration.',403);
    if(!snapshot.user.email_verified)throw fail('Verify your company email to finish automatic connection.',403);
    const test=(await this.store.pool.query("SELECT id,status FROM agentibe_connection_tests WHERE supplier_id=$1 AND website_id=$2 AND revision=$3 AND created_at>clock_timestamp()-interval '24 hours' ORDER BY created_at DESC LIMIT 1",[supplierId,websiteId,snapshot.revision])).rows[0];
    if(test?.status!=='passed')throw fail('Run a current successful known-item test to finish connection.',409);
    await this.accounts.unit(supplierId,{writeAccount:true,withPolicy:true},async domain=>{const account=domain.account(supplierId);if(['suspended','removed'].includes(account.status))throw fail('This supplier account is restricted.',403);await domain.approve(supplierId,{authorityRef:'supplier-api-authorisation:'+websiteId+':'+snapshot.site.apiAuthorization.version,connectionId:snapshot.config.id,acceptanceRef:'automatic-known-item-test:'+test.id},actor);account.verification={...account.verification,scope:'automated_connection_checks',businessOwnershipVerified:false};});
    const previous=await this.row(snapshot.config.id),retained=previous?.revision===snapshot.revision?previous.config:null;
    const result=previous?.revision===snapshot.revision&&await this.current(previous)?{id:previous.id,published:true,trackingApproved:previous.config.trackingApproved,mode:previous.config.mode}:await this.publish(supplierId,websiteId,{evidenceRef:'automatic-known-item-test:'+test.id,trackingApproved:retained?.trackingApproved===true,orderVerification:retained?.orderVerification||null,mediaDisplayApproved:retained?.mediaDisplayApproved===true,mediaEvidenceRef:retained?.authorization?.evidenceRef||null},actor);
    await this.store.transaction(async client=>{const row=(await client.query("SELECT revision FROM agentibe_shared_documents WHERE domain='supplier_review_request' AND tenant_id=$1 AND id=$2 FOR UPDATE",[supplierId,websiteId])).rows[0];await this.store.put('supplier_review_request',supplierId,websiteId,{websiteId,revision:snapshot.revision,testId:test.id,status:'active',automatic:true,at:new Date().toISOString()},{client,revision:row?.revision||'0'});});return {...result,status:'active',automatic:true};
  }
  async publish(supplierId,websiteId,{evidenceRef,mediaDisplayApproved=false,mediaEvidenceRef=null,trackingApproved=false,orderVerification=null},actor){
    if(actor?.role!=='admin'||!actor.id)throw fail('Administrator permission required.',403);text(actor.id,160);evidenceRef=text(evidenceRef);
    if(mediaDisplayApproved)text(mediaEvidenceRef);
    const snapshot=await this.snapshot(supplierId,websiteId);
    if(snapshot.user.email_verified!==true)throw fail('Verify the supplier company email before publication.',403);
    const access=await this.accounts.connectionAccess(supplierId,snapshot.config.id);
    if(access.status!=='active'||!access.connectionAccepted)throw fail('Account, commission and connection approval are required.',403);
    const test=(await this.store.pool.query("SELECT id,status FROM agentibe_connection_tests WHERE supplier_id=$1 AND website_id=$2 AND revision=$3 AND created_at>clock_timestamp()-interval '24 hours' ORDER BY created_at DESC LIMIT 1",[supplierId,websiteId,snapshot.revision])).rows[0];
    if(test?.status!=='passed')throw fail('A current successful known-item search test is required.',409);
    const account=await this.accounts.account(supplierId),accountSite=account.websites?.find(site=>new URL(site.url).origin===new URL(snapshot.site.url).origin);
    if(!accountSite)throw fail('This website is not attached to the supplier account.',403);
    const config={...snapshot.config,enabled:true,mode:'commerce',mediaDisplayApproved:mediaDisplayApproved===true,trackingApproved:trackingApproved===true,orderVerification,authorization:{approved:true,approvedBy:actor.id,evidenceRef}};
    if(trackingApproved&&(!this.verifyAttribution||!await this.verifyAttribution({supplierId,websiteId,config})))throw fail('Verified supplier-site order attribution is required before enabling handoff.',403);
    await this.createDriver(snapshot,config,async()=>access);
    await this.store.transaction(async client=>{
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['publication:'+supplierId+':'+websiteId]);
      const locked=(await client.query('SELECT data FROM agentibe_supplier_accounts WHERE id=$1 FOR UPDATE',[supplierId])).rows[0];if(locked?.data.status!=='active')throw fail('Supplier account is no longer active.',403);const fresh=await this.snapshot(supplierId,websiteId,{client});if(fresh.revision!==snapshot.revision)throw fail('Connection changed during activation. Test the current configuration.',409);
      await client.query('UPDATE agentibe_supplier_connections SET enabled=false WHERE supplier_id=$1 AND website_id=$2 AND id<>$3',[supplierId,websiteId,config.id]);
      await client.query('UPDATE agentibe_supplier_routing SET enabled=false WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1 AND website_id=$2)',[supplierId,websiteId]);
      const result=await client.query('INSERT INTO agentibe_supplier_connections(id,supplier_id,website_id,account_website_id,enabled,revision,generation,config,approved_by,evidence) VALUES($1,$2,$3,$4,true,$5,gen_random_uuid(),$6::json,$7,$8) ON CONFLICT(id) DO UPDATE SET enabled=true,revision=excluded.revision,generation=excluded.generation,config=excluded.config,approved_by=excluded.approved_by,evidence=excluded.evidence,published_at=clock_timestamp() WHERE agentibe_supplier_connections.supplier_id=excluded.supplier_id AND agentibe_supplier_connections.website_id=excluded.website_id RETURNING id',[config.id,supplierId,websiteId,accountSite.id,snapshot.revision,encoded(config),actor.id,evidenceRef]);
      if(!result.rowCount)throw fail('Connection identity belongs to another website or supplier.',409);
      await client.query('DELETE FROM agentibe_supplier_routing WHERE connection_id=$1',[config.id]);
      for(const category of config.categories){
        const values=category==='goods'?config.productGroupIds:category==='services'?config.serviceGroupIds:null;
        for(const group of values?.length?[...new Set(values)]:['*'])await client.query('INSERT INTO agentibe_supplier_routing(connection_id,category,group_id,country,area,enabled,lat,lng) VALUES($1,$2,$3,$4,$5,true,$6,$7)',[config.id,category,group,config.supplierCountry,normal(config.supplierArea),typeof config.supplierLat==='number'?config.supplierLat:null,typeof config.supplierLng==='number'?config.supplierLng:null]);
      }
      await client.query('DELETE FROM agentibe_connection_health WHERE id=$1',[config.id]);
      await this.notices.schedule(supplierId,'published-'+randomUUID(),{title:'Website connection published',message:'Your approved catalogue connection is available to matching buyer requests.',websiteId},{client});
    }).catch(error=>{if(error.code==='23505')throw fail('Publication changed concurrently. Review this website again.',409);throw error;});
    return {id:config.id,published:true,trackingApproved:config.trackingApproved,mode:config.mode};
  }
  async row(id,{client=null}={}){return (await (client||this.store.pool).query('SELECT * FROM agentibe_supplier_connections WHERE id=$1 AND enabled',[identity(id)])).rows[0]||null;}
  async current(row,{client=null}={}){
    if(!row)return null;
    try{
      const latest=await this.row(row.id,{client});if(!latest||latest.revision!==row.revision||latest.generation!==row.generation)return null;
      const snapshot=await this.snapshot(row.supplier_id,row.website_id,{client});
      if(!snapshot.user.email_verified||snapshot.revision!==row.revision)return null;
      const access=await this.accounts.connectionAccess(row.supplier_id,row.id,{client});
      if(access.status!=='active'||!access.connectionAccepted)return null;
      if(latest.config.trackingApproved&&(!this.verifyAttribution||!await this.verifyAttribution({supplierId:row.supplier_id,websiteId:row.website_id,config:latest.config,client})))return null;
      return {snapshot,access};
    }catch(error){if(isStorageFailure(error))throw error;return null;}
  }
  async driver(row){
    const active=await this.current(row);if(!active)return null;
    return this.createDriver(active.snapshot,row.config,async()=>{const now=await this.current(row);return now?now.access:{id:row.supplier_id,status:'disabled',connectionAccepted:false};});
  }
  async candidates(request,{supplierId=null}={}){
    validateRequest(request);if(supplierId){identity(supplierId);const {rows}=await this.store.pool.query('SELECT c.* FROM agentibe_supplier_connections c LEFT JOIN agentibe_connection_health h ON h.id=c.id AND h.revision=c.revision WHERE c.supplier_id=$1 AND c.enabled AND (h.paused_until IS NULL OR h.paused_until<=clock_timestamp()) ORDER BY c.id LIMIT 100',[supplierId]);return {rows:rows.filter(row=>row.config.categories.includes(request.category)),groups:{mode:'favourite_supplier',ids:[]}};}const groups=routingGroups(request),local=request.scope==='local',global=request.scope==='global',country=global?null:local?request.buyerCountry:request.supplierCountry;
    if(groups.lookup.length>1000)throw fail('Routing taxonomy exceeds the supported query budget.',409);
    const geo=typeof request.searchLat==='number'&&typeof request.searchLng==='number'?coordinateBox(request.searchLat,request.searchLng,request.searchRadiusKm||50):null;
    const values=[country,request.category,local?normal(request.searchArea):null,groups.lookup,global?request.buyerCountry:null,global?normal(request.searchArea||''):null,geo?.latMin??null,geo?.latMax??null,geo?.lngMin??null,geo?.lngMax??null];
    const within='($7::float8 IS NOT NULL AND lat BETWEEN $7 AND $8 AND lng BETWEEN $9 AND $10)';
    const priority=`CASE WHEN $5::text IS NULL THEN 0 WHEN country=$5::text AND (area=$6::text OR ${within}) THEN 0 WHEN country=$5::text THEN 1 ELSE 2 END`;
    // Filter unavailable publications before the bound, then carry location rank
    // through group deduplication and the final connection lookup.
    const eligible=`EXISTS(SELECT 1 FROM agentibe_supplier_connections c WHERE c.id=r.connection_id AND c.enabled AND NOT EXISTS(SELECT 1 FROM agentibe_connection_health h WHERE h.id=c.id AND h.revision=c.revision AND h.paused_until>clock_timestamp()))`;
    const matching=`SELECT r.connection_id,${priority} AS priority FROM agentibe_supplier_routing r WHERE r.enabled AND ($1::text IS NULL OR country=$1) AND category=$2 AND ($3::text IS NULL OR area=$3 OR ${within}) AND ${eligible}`;
    const source=groups.lookup.length?
      `SELECT routed.connection_id,routed.priority FROM unnest($4::text[]) g(group_id) CROSS JOIN LATERAL(${matching} AND group_id=g.group_id ORDER BY priority,connection_id LIMIT 100) routed`:
      `SELECT connection_id,MIN(priority) AS priority FROM (${matching} AND cardinality($4::text[])=0) matches GROUP BY connection_id ORDER BY priority,connection_id LIMIT 100`;
    const {rows}=await this.store.pool.query(`WITH candidates AS MATERIALIZED(${source}),shortlist AS MATERIALIZED(SELECT connection_id,MIN(priority) AS priority FROM candidates GROUP BY connection_id ORDER BY priority,connection_id LIMIT 100) SELECT c.*,s.priority AS routing_priority FROM shortlist s JOIN agentibe_supplier_connections c ON c.id=s.connection_id LEFT JOIN agentibe_connection_health h ON h.id=c.id AND h.revision=c.revision WHERE c.enabled AND (h.paused_until IS NULL OR h.paused_until<=clock_timestamp()) ORDER BY s.priority,c.id`,values);
    return {rows,groups};
  }
  async disable(supplierId,websiteId,actor){
    if(!actor?.id||actor.role!=='admin'&&!(actor.role==='supplier'&&actor.accountId===supplierId))throw fail('Connection access denied.',403);
    identity(supplierId);identity(websiteId);
    await this.store.transaction(async client=>{
      await client.query('UPDATE agentibe_supplier_connections SET enabled=false WHERE supplier_id=$1 AND website_id=$2',[supplierId,websiteId]);
      await client.query('UPDATE agentibe_supplier_routing SET enabled=false WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1 AND website_id=$2)',[supplierId,websiteId]);
    });return {disabled:true};
  }
  async observe(row,status,startedAt){
    if(!['success','search_reachable','timeout','unauthorized','rate_limited','invalid_response','blocked_endpoint','redirect_blocked','transport_error','supplier_error','unsupported','invalid_request','failed'].includes(status))status='failed';
    const healthy=['success','search_reachable'].includes(status),state=healthy?'healthy':'unavailable';
    await this.store.transaction(async client=>{
      const active=(await client.query('SELECT revision,generation FROM agentibe_supplier_connections WHERE id=$1 AND enabled FOR SHARE',[row.id])).rows[0];if(active?.revision!==row.revision||active?.generation!==row.generation)return;
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['health:'+row.id]);
      const previous=(await client.query('SELECT * FROM agentibe_connection_health WHERE id=$1 FOR UPDATE',[row.id])).rows[0];
      if(previous?.revision===row.revision&&previous.observed_at>startedAt)return;
      const old=previous?.revision===row.revision?previous:null,failures=healthy?0:(old?.failures||0)+1,delay=Math.min(1800000,this.healthRetryMs*2**Math.min(failures-1,3));
      await client.query("INSERT INTO agentibe_connection_health(id,revision,state,code,failures,observed_at,last_success,paused_until) VALUES($1,$2,$3,$4,$5,$6,CASE WHEN $7 THEN clock_timestamp() ELSE $8 END,CASE WHEN $7 THEN NULL ELSE clock_timestamp()+($9::integer*interval '1 millisecond') END) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,state=excluded.state,code=excluded.code,failures=excluded.failures,observed_at=excluded.observed_at,last_success=excluded.last_success,paused_until=excluded.paused_until",[row.id,row.revision,state,healthy?'success':status,failures,startedAt,healthy,old?.last_success||null,delay]);
      if(!healthy&&old?.state!=='unavailable'||healthy&&old?.state==='unavailable')await this.notices.schedule(row.supplier_id,'health-'+randomUUID(),{title:healthy?'Catalogue API connection restored':'Catalogue API needs attention',message:healthy?'Your authorised catalogue API responded again.':'The catalogue API did not respond successfully ('+status+'). Check this website’s credential and configuration before testing again.',websiteId:row.website_id},{client});
    });
  }
}
