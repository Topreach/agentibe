import {SEARCH_POLICY,searchConnectionLimit,shortlistSearchResults,platformLimitedAttempt} from '../search-policy.mjs';
import {SharedAdmission} from './admission.mjs';
import {rankSupplierCandidates} from '../supplier-candidate-ranking.mjs';
import {matchingCostRequest} from '../supplier-matching.mjs';
import {SharedNotifications} from './notifications.mjs';
import {createHash,randomBytes} from 'node:crypto';
import {retrieve,validateRequest} from '../engine.mjs';
import {approvedUrl} from '../connections/transport.mjs';
import {buyerOfferDetails} from '../buyer-offer-details.mjs';
import {isStorageFailure} from '../storage-errors.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const token=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const identity=value=>{if(typeof value!=='string'||!value.trim()||value.length>160)throw fail('Verified transaction identity is required.');return value;};
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const encoded=(value,max=262144)=>{const result=JSON.stringify(value);if(Buffer.byteLength(result)>max)throw fail('Supplier evidence exceeds its limit.',413);return result;};
export const COMMERCE_SCHEMA=`
CREATE TABLE IF NOT EXISTS agentibe_search_offers(
 token_hash TEXT PRIMARY KEY,owner TEXT NOT NULL,connection_id TEXT NOT NULL REFERENCES agentibe_supplier_connections(id),generation UUID NOT NULL,
 data JSON NOT NULL,expires_at TIMESTAMPTZ NOT NULL DEFAULT(clock_timestamp()+interval '10 minutes'));
CREATE INDEX IF NOT EXISTS agentibe_search_offers_expiry ON agentibe_search_offers(expires_at);
CREATE INDEX IF NOT EXISTS agentibe_search_offers_owner ON agentibe_search_offers(owner,expires_at);
CREATE TABLE IF NOT EXISTS agentibe_buyer_focus(
 owner TEXT NOT NULL,thread_id TEXT NOT NULL,offer_hash TEXT NOT NULL REFERENCES agentibe_search_offers(token_hash) ON DELETE CASCADE,
 expires_at TIMESTAMPTZ NOT NULL,PRIMARY KEY(owner,thread_id));
CREATE TABLE IF NOT EXISTS agentibe_shared_referrals(
 token_hash TEXT PRIMARY KEY,owner TEXT NOT NULL,supplier_id TEXT NOT NULL REFERENCES agentibe_supplier_accounts(id),
 connection_id TEXT NOT NULL REFERENCES agentibe_supplier_connections(id),data JSON NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL DEFAULT(clock_timestamp()+interval '30 days'));
CREATE INDEX IF NOT EXISTS agentibe_shared_referrals_expiry ON agentibe_shared_referrals(expires_at);
CREATE TABLE IF NOT EXISTS agentibe_supplier_catalog(
 connection_id TEXT NOT NULL,offer_id TEXT NOT NULL,data JSONB NOT NULL,search_text TEXT NOT NULL,
 pushed_at TIMESTAMPTZ NOT NULL,expires_at TIMESTAMPTZ NOT NULL,PRIMARY KEY(connection_id,offer_id));
CREATE INDEX IF NOT EXISTS agentibe_supplier_catalog_expiry ON agentibe_supplier_catalog(connection_id,expires_at);
CREATE TABLE IF NOT EXISTS agentibe_supplier_knowledge(
 connection_id TEXT PRIMARY KEY,data JSONB NOT NULL,pushed_at TIMESTAMPTZ NOT NULL,expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS agentibe_supplier_webhook_events(
 connection_id TEXT NOT NULL,event_id TEXT NOT NULL,payload_hash TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),PRIMARY KEY(connection_id,event_id));
`;
export async function migrateSharedCommerce(store){return store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-commerce-schema-v1'))");await client.query(COMMERCE_SCHEMA);});}
class SharedFocus {
  constructor(runtime){this.runtime=runtime;this.store=runtime.store;}
  validate(threadId,owner){if(!token(owner)||typeof threadId!=='string'||!/^[-a-zA-Z0-9_]{16,80}$/.test(threadId))throw fail('Valid buyer conversation required.');}
  describe(saved,expires){return {selectionId:hash(JSON.stringify([saved.rowId,saved.generation,saved.offer.id,saved.offerHash])),supplierName:saved.offer.supplier?.name||'Selected supplier',supplierId:saved.offer.supplier?.id||saved.rowId,supplierCountry:saved.offer.supplier?.country||null,supplierArea:saved.offer.supplier?.area||null,offerTitle:saved.offer.title,offerId:saved.offer.id,variantId:saved.offer.identity?.variantId||null,expiresAt:expires.toISOString(),mode:'selected_offer'};}
  async select(threadId,offerToken,owner){
    this.validate(threadId,owner);const saved=await this.runtime.offer(offerToken,owner);
    const result=await this.store.pool.query('INSERT INTO agentibe_buyer_focus(owner,thread_id,offer_hash,expires_at) SELECT owner,$3,token_hash,expires_at FROM agentibe_search_offers WHERE token_hash=$1 AND owner=$2 AND expires_at>clock_timestamp() ON CONFLICT(owner,thread_id) DO UPDATE SET offer_hash=excluded.offer_hash,expires_at=excluded.expires_at RETURNING expires_at',[hash(offerToken),owner,threadId]);
    if(!result.rowCount)throw fail('Select a refreshed offer before continuing.',409);
    return this.describe(saved,result.rows[0].expires_at);
  }
  async read(threadId,owner){
    this.validate(threadId,owner);
    const row=(await this.store.pool.query('SELECT offer_hash,expires_at FROM agentibe_buyer_focus WHERE owner=$1 AND thread_id=$2 AND expires_at>clock_timestamp()',[owner,threadId])).rows[0];
    if(!row)throw fail('Select a current offer to continue this supplier discussion.',409);
    const saved=await this.runtime.lookupHash(row.offer_hash,owner);return {saved,focus:this.describe(saved,row.expires_at)};
  }
  async clear(threadId,owner){this.validate(threadId,owner);await this.store.pool.query('DELETE FROM agentibe_buyer_focus WHERE owner=$1 AND thread_id=$2',[owner,threadId]);return {cleared:true};}
}
export class SharedCommerce {
  constructor({registry,admission=new SharedAdmission({store:registry.store})}){this.admission=admission;this.registry=registry;this.store=registry.store;this.accounts=registry.accounts;this.activeSearches=0;this.focus=new SharedFocus(this);}
  async migrate(){await this.registry.migrate();await this.admission.migrate();await migrateSharedCommerce(this.store);}
  async search(request,owner,{supplierId=null,maxConnections=SEARCH_POLICY.maximumConnections}={}){
    maxConnections=searchConnectionLimit(maxConnections);request=matchingCostRequest(request);
    validateRequest(request);if(!token(owner))throw fail('Search session required.');if(this.activeSearches>=8)throw fail('Search capacity reached. Please retry.',429);this.activeSearches++;
    let searchLease;try{
      searchLease=await this.admission.acquire('buyer-search',32,{leaseMs:60000});if(!searchLease)throw fail('Shared search capacity reached. Please retry.',429);
      const capacityLimited=new Set(),internalFailures=new Set();
      const routed=await this.registry.candidates(request,{supplierId}),drivers=[],selected=[],counts=new Map();routed.rows=rankSupplierCandidates(routed.rows,request,owner);let unavailable=0;
      for(let i=0;i<routed.rows.length&&selected.length<maxConnections;i+=8){
        const batch=await Promise.all(routed.rows.slice(i,i+8).map(async row=>{
          try{return {row,driver:await this.registry.driver(row)};}catch(error){if(isStorageFailure(error))throw error;return {row,driver:null,unavailable:true};}
        }));
        for(const item of batch){
          if(item.unavailable)unavailable++;
          if(!item.driver||(counts.get(item.row.supplier_id)||0)>=2||selected.length>=maxConnections)continue;
          counts.set(item.row.supplier_id,(counts.get(item.row.supplier_id)||0)+1);selected.push(item.row);
          const source=item.driver.search.bind(item.driver),bounded={...item.driver};
          bounded.search=async(query,options)=>{
            let supplierLease,globalLease;try{
            await this.admission.assert(searchLease);
            globalLease=await this.admission.acquire('supplier-network-search',SEARCH_POLICY.globalSupplierConcurrency,{leaseMs:this.registry.deadlineMs+1000});
            if(!globalLease){capacityLimited.add(item.row.id);throw Object.assign(Error('Supplier network capacity reached.'),{code:'capacity_limited'});}
            supplierLease=await this.admission.acquire('supplier-search:'+item.row.supplier_id,2,{leaseMs:this.registry.deadlineMs+1000});
            if(!supplierLease){capacityLimited.add(item.row.id);throw Object.assign(Error('Supplier search capacity reached.'),{code:'capacity_limited'});}
            if(options.signal?.aborted)throw Object.assign(Error('timeout'),{code:'timeout'});
            const raw=await source(query,options);
            await this.admission.assert(supplierLease);await this.admission.assert(globalLease);
if(options.signal?.aborted)throw fail('Supplier search cancelled.');
            if(!await this.registry.current(item.row))throw Object.assign(Error('Connection changed.'),{code:'unauthorized'});
            const listings=Array.isArray(raw)?raw:raw?.listings;if(!Array.isArray(listings)||listings.length>100)throw Object.assign(Error('Invalid supplier response.'),{code:'invalid_response'});
            const kept=listings;try{for(const offer of kept)encoded(offer,65536);}catch{throw Object.assign(Error('Oversized supplier evidence.'),{code:'invalid_response'});}
            let coverage=raw?.coverage||null;try{encoded(coverage,4096);}catch{coverage=null;}
            coverage={...(coverage&&typeof coverage==='object'&&!Array.isArray(coverage)?coverage:{}),exhaustive:false,returnedByAdapter:listings.length,retainedForComparison:kept.length,applicationTruncated:listings.length>kept.length,hasMore:listings.length>kept.length||coverage?.hasMore===true};
            return {listings:kept,coverage,unsupportedFilters:Array.isArray(raw?.unsupportedFilters)?raw.unsupportedFilters.filter(value=>typeof value==='string'&&value.length<=200).slice(0,50):[]};
            }catch(error){if(isStorageFailure(error)||error.code==='admission_lost')internalFailures.add(item.row.id);throw error;}
            finally{await this.admission.release(supplierLease);await this.admission.release(globalLease);}
          };
          drivers.push(bounded);
        }
      }
      const startedAt=(await this.store.pool.query('SELECT clock_timestamp() AS now')).rows[0].now,result=await retrieve(request,drivers,{timeoutMs:this.registry.deadlineMs,maxConnections});
      for(const attempt of result.attempts)if(capacityLimited.has(attempt.driver))attempt.status='capacity_limited';
      if(internalFailures.size)throw Object.assign(fail('Search infrastructure is temporarily unavailable. Please retry.',503),{code:'admission_unavailable'});
      await this.admission.assert(searchLease);
      await Promise.all(result.attempts.filter(attempt=>!capacityLimited.has(attempt.driver)&&!platformLimitedAttempt(attempt.status)).map(attempt=>{const row=selected.find(row=>row.id===attempt.driver);return row?this.registry.observe(row,attempt.status,startedAt):null;}));
      const records=[],active=new Map();
      for(const row of selected)active.set(row.id,await this.registry.current(row));
      for(const bucket of result.comparisons)bucket.offers=bucket.offers.filter(offer=>active.get(offer.source.connectionId));
      shortlistSearchResults(result);
      for(const bucket of result.comparisons){
        for(const offer of bucket.offers){
          const row=selected.find(value=>value.id===offer.source.connectionId),plain=randomBytes(32).toString('hex'),snapshot=structuredClone(offer);delete snapshot.offerToken;
          records.push({token_hash:hash(plain),owner,connection_id:row.id,generation:row.generation,data:{offer:snapshot,rowId:row.id,generation:row.generation,request:{category:request.category,quantity:request.quantity,mode:request.mode,transaction:request.transaction,scope:request.scope,buyerCountry:request.buyerCountry,supplierCountry:request.supplierCountry,searchArea:request.searchArea,requirements:request.requirements||{},destination:request.destination||null},retrievedAt:startedAt.getTime()}});
          offer.offerToken=plain;offer.procurement={requiresQuotation:request.mode==='Wholesale',quantity:request.quantity};offer.attributionAvailable=row.config.trackingApproved===true;offer.pilotReadOnly=false;
        }
      }
      result.comparisons=result.comparisons.filter(bucket=>bucket.offers.length);
      if(result.status==='completed'&&!result.comparisons.length)result.status='no_match';
      await this.store.transaction(async client=>{
        await this.admission.assert(searchLease,{client,lock:true});
        if(records.length)await client.query('INSERT INTO agentibe_search_offers(token_hash,owner,connection_id,generation,data) SELECT x.token_hash,x.owner,x.connection_id,x.generation,x.data FROM json_to_recordset($1::json) AS x(token_hash text,owner text,connection_id text,generation uuid,data json)',[encoded(records,4194304)]);
        await this.admission.assert(searchLease,{client,lock:true});
      });
      result.registry={selected:drivers.length,candidateWindow:100,maximumConnections:maxConnections,maximumPerSupplier:2,maximumOffersPerConnection:5,shortlistLimit:12,concurrency:8,searchDeadlineMs:25000,sharedSupplierNetworkLimit:64,configurationUnavailable:unavailable,capacityLimited:capacityLimited.size,sharedSearchLimit:32,sharedSupplierSearchLimit:2,routingMode:routed.groups.mode,requestedGroups:routed.groups.ids,registryIndex:'postgres_category_group_and_location',candidateSelection:'location_capabilities_and_session_diversification',capabilityRankingScope:'bounded_candidate_window',groupMatchIsNotStockConfirmation:true,exhaustive:false};
      return result;
    }finally{this.activeSearches--;await this.admission.release(searchLease);}
  }
  async lookupHash(tokenHash,owner){
    if(!token(tokenHash)||!token(owner))throw fail('Offer not found.',404);
    const row=(await this.store.pool.query('SELECT data FROM agentibe_search_offers WHERE token_hash=$1 AND owner=$2 AND expires_at>clock_timestamp()',[tokenHash,owner])).rows[0];
    if(!row)throw fail('Offer expired; search again.',404);
    const saved=row.data,current=await this.registry.row(saved.rowId);
    if(!current||current.generation!==saved.generation||!await this.registry.current(current))throw fail('Supplier connection is no longer available.',409);
    return {...saved,offerHash:tokenHash};
  }
  async offer(value,owner){if(!token(value))throw fail('Offer not found.',404);return this.lookupHash(hash(value),owner);}
  // Buyer-controlled purge: live offer snapshots only — the focus table cascades
  // by key, and referrals/orders keep their own frozen evidence and stay untouched.
  async clearOwnerSearchData(owner){if(!token(owner))return {offers:0};const result=await this.store.pool.query('DELETE FROM agentibe_search_offers WHERE owner=$1',[owner]);return {offers:result.rowCount};}
  async peerOffers(owner,saved){
    if(!owner)return [];
    const {rows}=await this.store.pool.query('SELECT data FROM agentibe_search_offers WHERE owner=$1 AND expires_at>clock_timestamp() LIMIT 50',[owner]);
    return rows.map(r=>r.data).filter(s=>s.offer?.id!==saved.offer?.id&&s.request?.category===saved.request?.category).slice(0,10).map(s=>({title:s.offer.title,price:s.offer.price||null,supplier:s.offer.supplier?.name||null,country:s.offer.supplier?.country||null,area:s.offer.supplier?.area||null,availability:s.offer.availability?.status||null,sourceUrl:s.offer.source?.url||null}));
  }
  async questionContext(saved,{owner=null}={}){
    const row=await this.registry.row(saved.rowId);if(!row||row.generation!==saved.generation)throw fail('Supplier connection changed.',409);
    const driver=await this.registry.driver(row);if(!driver)throw fail('Supplier connection is no longer available.',409);
    const peerOffers=await this.peerOffers(owner,saved),base={...saved.offer,...(peerOffers.length?{peerOffers}:{})};
    if(!driver.capabilities.knowledge||typeof driver.knowledge!=='function')return {...base,supplierKnowledge:[],supplierKnowledgeStatus:'not_configured'};
    let facts,status;
    try{facts=await driver.knowledge({signal:AbortSignal.timeout(this.registry.deadlineMs)});status=facts.length?'available':'empty';}catch{facts=[];status='unavailable';}
    if(!await this.registry.current(row))throw fail('Supplier connection changed.',409);
    return {...base,supplierKnowledge:facts,supplierKnowledgeStatus:status};
  }
  async buyerDetails(value,owner){
    const saved=await this.offer(value,owner),row=await this.registry.row(saved.rowId),context=await this.questionContext(saved,{owner}),reviews=await this.accounts.publicSupplierReviews(row.supplier_id);
    if(!await this.registry.current(row))throw fail('Supplier connection changed.',409);
    const result=buyerOfferDetails(context,reviews,{checkoutAvailable:row.config.trackingApproved===true});
    result.reviews.count=reviews.publishedReviewCount;result.reviews.averageRating=reviews.averageRating;return result;
  }
  async resolveEnquiryOffer(value,owner){const saved=await this.offer(value,owner),row=await this.registry.row(saved.rowId);return {live:!!row,mode:'commerce',supplierId:row.supplier_id,websiteId:row.website_id,connectionId:row.id,offer:saved.offer,request:saved.request};}
  async lockConnection(row,client){
    const account=await client.query('SELECT id FROM agentibe_supplier_accounts WHERE id=$1 FOR UPDATE',[row.supplier_id]);
    if(!account.rowCount)throw fail('Supplier account is no longer available.',409);
    const before=await this.registry.current(row,{client});if(!before)throw fail('Supplier approval changed before confirmation.',409);
    const locked=await client.query("SELECT c.id FROM agentibe_users u JOIN agentibe_onboarding_drafts d ON d.owner_id=u.id AND d.id=$4 JOIN agentibe_supplier_connections c ON c.supplier_id=u.id AND c.id=$2 WHERE u.id=$1 AND u.role='supplier' AND c.enabled AND c.generation=$3 FOR SHARE OF u,d,c",[row.supplier_id,row.id,row.generation,before.snapshot.draftId]);
    if(!locked.rowCount)throw fail('Supplier approval changed before confirmation.',409);
    await client.query('SELECT version FROM agentibe_supplier_credentials WHERE supplier_id=$1 AND website_id=$2 FOR SHARE',[row.supplier_id,row.website_id]);
    const current=await this.registry.current(row,{client});if(!current)throw fail('Supplier connection changed before confirmation.',409);
    const accepted=await this.accounts.acceptedAgreement(row.supplier_id,row.id,row.website_id,{client});return {...current,accepted};
  }
  async handoff({offerToken,confirm,buyerAccountId},owner){
    if(confirm!==true)throw fail('Buyer confirmation required.');if(!buyerAccountId)throw fail('Buyer sign-in required before handoff.',401);identity(buyerAccountId);
    const saved=await this.offer(offerToken,owner);if(saved.request?.mode==='Wholesale')throw fail('Bulk orders require an accepted supplier quotation before checkout.',409);const row=await this.registry.row(saved.rowId);if(!row?.config.trackingApproved)throw fail('Supplier-site order attribution is not enabled.',409);
    const driver=await this.registry.driver(row);if(!driver)throw fail('Supplier connection is no longer available.',409);
    const signal=AbortSignal.timeout(this.registry.deadlineMs),refresh=driver.capabilities.detailLookup?{listings:[await driver.getOffer(saved.offer,{signal})]}:await driver.search({...saved.request,transaction:saved.offer.transaction,searchPhrase:saved.offer.title},{signal});
    const current=refresh.listings.find(offer=>offer.id===saved.offer.id);
    if(!current||!same(current.price,saved.offer.price)||!same([current.identity?.productId||null,current.identity?.variantId||null],[saved.offer.identity?.productId||null,saved.offer.identity?.variantId||null]))throw fail('The offer changed; search and review it again.',409);
    if(current.attributes?.stock?.value===false||current.attributes?.availability?.value===false||current.purchaseEligibility==='not_purchasable')throw fail('Offer is no longer available.',409);
    if(current.missingSourceFields?.includes('purchase_page_url'))throw fail('Supplier product page is not available.',409);
    const destination=approvedUrl(current.actions?.find(action=>['checkout_handoff','booking_handoff','quote_request_handoff'].includes(action.type))?.url||current.source.url);
    if(destination.origin!==new URL(row.config.baseUrl).origin)throw fail('Supplier handoff destination requires separate approval.',403);
    const before=await this.registry.current(row);if(!before)throw fail('Supplier connection changed before confirmation.',409);
    const reference=randomBytes(32).toString('hex');
    const stored=await this.store.transaction(async client=>{
      const {accepted}=await this.lockConnection(row,client);
      const record={accountId:row.supplier_id,connectionId:row.id,websiteId:row.website_id,buyerAccountId,offer:current,request:saved.request,agreement:accepted.agreement,fingerprint:accepted.fingerprint,issuedAt:Date.now(),destination:destination.href};
      if(hash(JSON.stringify(record.agreement))!==record.fingerprint)throw fail('Agreement snapshot is inconsistent.',409);
      return client.query('INSERT INTO agentibe_shared_referrals(token_hash,owner,supplier_id,connection_id,data) VALUES($1,$2,$3,$4,$5::json) RETURNING expires_at',[hash(reference),owner,row.supplier_id,row.id,encoded(record)]);
    });
    destination.searchParams.set('agentibe_ref',reference);
    return {url:destination.href,reference,expiresAt:stored.rows[0].expires_at.toISOString(),notice:'Supplier handoff, not a payment or reservation.'};
  }
  async referral(reference,supplierId){
    if(!token(reference))throw fail('Invalid referral.');identity(supplierId);
    const row=(await this.store.pool.query('SELECT data FROM agentibe_shared_referrals WHERE token_hash=$1 AND supplier_id=$2 AND expires_at>clock_timestamp()',[hash(reference),supplierId])).rows[0];
    if(!row)throw fail('Referral is unknown or expired.',404);return row.data;
  }
  async buyerReferrals(owner){if(!token(owner))return [];
   const rows=(await this.store.pool.query("SELECT r.token_hash,r.data FROM agentibe_shared_referrals r WHERE r.owner=$1 AND r.expires_at>clock_timestamp() ORDER BY r.token_hash LIMIT 50",[owner])).rows;
   const reported=new Set((await this.store.pool.query("SELECT DISTINCT data->>'referralId' AS ref FROM agentibe_orders WHERE data->>'referralId' = ANY($1::text[]) AND data->>'status' NOT IN('superseded','voided')",[rows.map(r=>r.token_hash)])).rows.map(r=>r.ref));
   return rows.filter(row=>!reported.has(row.token_hash)).map(row=>{const record=row.data;return {referralKey:row.token_hash,supplierAccountId:record.accountId,connectionId:record.connectionId,websiteId:record.websiteId,title:record.offer?.title||'Selected offer',currency:record.offer?.price?.currency||null,priceMinor:record.offer?.price?.amount??null,issuedAt:record.issuedAt,destination:record.destination,reported:false};});}
  async confirmBuyerPurchase({referralKey,totalMinor,currency,supplierOrderId},owner,buyer){if(!token(referralKey))throw fail('Referral not found.',404);const row=(await this.store.pool.query('SELECT data FROM agentibe_shared_referrals WHERE token_hash=$1 AND owner=$2',[referralKey,owner])).rows[0];if(!row)throw fail('Referral not found.',404);const context=row.data;if(context.buyerAccountId!==buyer.id)throw fail('This referral belongs to another buyer.',403);const amount=Number(totalMinor);if(!Number.isSafeInteger(amount)||amount<=0||amount>1e12)throw fail('Declare the amount you paid in minor units.');if(currency!==context.offer?.price?.currency)throw fail('Declare the purchase in the reviewed offer currency.');
   const rules=context.agreement.rules?.filter(r=>r.websiteId===context.websiteId&&r.category===context.request.category);let rule;if(rules){const groups=context.request.category==='services'?context.offer.serviceGroupIds:context.offer.productGroupIds;const matches=rules.filter(r=>!r.groupId||groups?.includes(r.groupId));if(matches.length!==1)throw fail('Purchase needs unambiguous agreement classification.');rule=matches[0];}
   const productId=context.offer.identity?.productId||context.offer.id,order={orderId:typeof supplierOrderId==='string'&&supplierOrderId.trim()?supplierOrderId.trim().slice(0,120):'buyer-report:'+referralKey.slice(0,24),connectionId:context.connectionId,websiteId:context.websiteId,sourceOrigin:new URL(context.destination).origin,referralId:referralKey,buyerAccountId:buyer.id,currency,totalMinor:amount,eligibleMinor:amount,evidenceRef:'buyer_confirmed:'+buyer.id,agreementFingerprint:context.fingerprint,lines:[{productId,title:context.offer.title,variant:context.offer.identity?.variantId||null,quantity:context.request.quantity,lineId:'buyer-report',websiteId:context.websiteId,category:context.request.category,groupId:rule?.groupId??null,mode:context.request.mode,eligibleMinor:amount}]};
   const recorded=await this.accounts.reportBuyerPurchase(context.accountId,order,{role:'buyer',id:buyer.id,accountId:buyer.id},{agreementSnapshot:context.agreement,agreementFingerprint:context.fingerprint});
   if(!recorded?.duplicate){const days=Math.round((this.accounts.buyerReportGraceMs||1814400000)/86400000);await new SharedNotifications(this.store).schedule(context.accountId,'buyer-report:'+referralKey,{title:'A buyer reported a purchase',message:'Verify the sale, report it through your attribution channel or dispute it. Unreconciled reports pause discovery after '+days+' days.',websiteId:context.websiteId});await this.store.enqueue(context.accountId,'supplier_notify','buyer-report:'+referralKey+':notify',{connectionId:context.connectionId,type:'sale.buyer_reported',data:{orderKey:recorded.key||recorded.orderKey,orderId:order.orderId}});}
   return {orderKey:recorded.key||recorded.orderKey,status:'buyer_reported',duplicate:recorded.duplicate===true};}
  // Trusted provider-verification ingress only. A signed merchant claim by
  // itself is not sufficient evidence for invoking this method.
  async paymentEvent(event,integration){
    if(!integration?.accountId||!integration.provider)throw fail('Verified payment integration required.',403);
    const id=identity(integration.accountId),provider=identity(integration.provider),actor={role:'integration',id:'payment:'+provider,accountId:id};
    identity(event.orderId);identity(event.transactionId);
    const selector={...(event.reference?{referralId:hash(event.reference)}:{}),...(event.websiteId?{websiteId:event.websiteId}:{}),...(event.orderKey?{orderKey:event.orderKey}:{})};
    if(event.type==='sale.paid'){
      const context=await this.referral(event.reference,id);
      if(event.currency!==context.offer.price.currency)throw fail('Payment currency differs from the reviewed offer.');
      if(context.expectedEligibleMinor!==undefined&&event.eligibleMinor!==context.expectedEligibleMinor)throw fail('Paid subtotal differs from the accepted quotation.');
      if(!Number.isSafeInteger(event.totalMinor)||event.totalMinor<=0||!Number.isSafeInteger(event.eligibleMinor)||event.eligibleMinor<0||event.eligibleMinor>event.totalMinor)throw fail('Invalid verified paid amounts.');
      if(!Array.isArray(event.lines)||event.lines.length!==1)throw fail('Each referral currently supports one selected offer line.');
      const line=event.lines[0],productId=context.offer.identity?.productId||context.offer.id;
      if(line.productId!==productId||line.quantity!==context.request.quantity||context.offer.identity?.variantId&&line.variantId!==context.offer.identity.variantId)throw fail('Paid product, variant or quantity differs from the referral.');
      const rules=context.agreement.rules?.filter(rule=>rule.websiteId===context.websiteId&&rule.category===context.request.category);let rule;
      if(rules){const groups=context.request.category==='services'?context.offer.serviceGroupIds:context.offer.productGroupIds,matches=rules.filter(rule=>!rule.groupId||groups?.includes(rule.groupId));if(matches.length!==1)throw fail('Paid offering needs unambiguous commission classification.');rule=matches[0];}
      return this.accounts.recordPaidSale(id,{eventId:provider+':payment:'+event.transactionId,connectionId:context.connectionId,websiteId:context.websiteId,sourceOrigin:new URL(context.destination).origin,orderId:event.orderId,referralId:hash(event.reference),buyerAccountId:context.buyerAccountId,currency:event.currency,totalMinor:event.totalMinor,eligibleMinor:event.eligibleMinor,evidenceRef:provider+':'+event.transactionId,agreementFingerprint:context.fingerprint,lines:[{productId,title:context.offer.title,variant:context.offer.identity?.variantId||null,quantity:line.quantity,lineId:line.lineId||'selected-offer',websiteId:context.websiteId,category:context.request.category,groupId:rule?.groupId??null,mode:context.request.mode,eligibleMinor:event.eligibleMinor}]},actor,{agreementSnapshot:context.agreement,agreementFingerprint:context.fingerprint});
    }
    if(event.type==='order.fulfilled'){
      if(!await this.accounts.findOrder(id,event.orderId,selector))throw Object.assign(fail('Paid order has not been recorded yet.',409),{code:'order_pending'});
      return this.accounts.markFulfillment(id,event.orderId,{...selector,evidenceRef:provider+':'+event.transactionId},actor);
    }
    if(event.type==='sale.refunded')return this.accounts.refund(id,event.orderId,{...selector,eventId:provider+':refund:'+event.transactionId,eligibleRefundMinor:event.eligibleRefundMinor,lineRefunds:event.lineRefunds,evidenceRef:provider+':'+event.transactionId},actor);
    if(['commission.collected','commission.reversed'].includes(event.type))return this.accounts.recordCommissionPayment(id,event.orderId,{...selector,eventId:provider+':'+event.type+':'+event.transactionId,type:event.type==='commission.collected'?'collection':'reversal',currency:event.currency,amountMinor:event.amountMinor,provider,transactionRef:event.transactionId,evidenceRef:provider+':'+event.transactionId},actor);
    throw fail('Unsupported verified payment event.');
  }
}
