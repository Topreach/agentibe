import {buyerOfferDetails} from './buyer-offer-details.mjs';
import {BuyerFocus} from './buyer-focus.mjs';
import {SupplierRoutingIndex} from './supplier-routing.mjs';
import {ConnectionHealth} from './connection-health.mjs';
import {OperatorWorkflow} from './operator-workflow.mjs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeDriver} from './connections/drivers.mjs';
import {approvedUrl} from './connections/transport.mjs';
import {retrieve,validateRequest} from './engine.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const normal=value=>String(value||'').normalize('NFKC').trim().toLowerCase();
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const integer=(value,name)=>{if(!Number.isSafeInteger(value)||value<0)throw fail(name+' must be non-negative minor units');return value;};

/** Local durable registry/referral service. No credentials are stored in registry JSON. */
export class CommerceRuntime{
 constructor({file=':memory:',accounts,dashboard,siteReader,driverFactory=makeDriver,http,clock=()=>Date.now(),deadlineMs=4000,supplierIdentityCheck=null}={}){
  this.supplierIdentityCheck=supplierIdentityCheck;this.accounts=accounts;this.dashboard=dashboard;this.siteReader=siteReader;this.driverFactory=driverFactory;this.http=http;this.clock=clock;this.deadlineMs=deadlineMs;
  const name=file instanceof URL?fileURLToPath(file):file;if(name!==':memory:')mkdirSync(dirname(name),{recursive:true});this.db=new DatabaseSync(name);
  this.db.exec(`PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;
   CREATE TABLE IF NOT EXISTS commerce_connections(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,website_id TEXT NOT NULL,account_website_id TEXT NOT NULL,country TEXT NOT NULL,area TEXT NOT NULL,enabled INTEGER NOT NULL,config TEXT NOT NULL,fingerprint TEXT NOT NULL,approved_by TEXT NOT NULL,evidence TEXT NOT NULL);
   CREATE INDEX IF NOT EXISTS commerce_route ON commerce_connections(enabled,country,area);
   CREATE TABLE IF NOT EXISTS commerce_offers(token_hash TEXT PRIMARY KEY,owner TEXT NOT NULL,data TEXT NOT NULL,expires INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS commerce_referrals(token_hash TEXT PRIMARY KEY,owner TEXT NOT NULL,account_id TEXT NOT NULL,data TEXT NOT NULL,expires INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS commerce_health(id TEXT PRIMARY KEY,failures INTEGER NOT NULL,paused_until INTEGER NOT NULL);
  `);this.routing=new SupplierRoutingIndex(this.db);this.focus=new BuyerFocus(this);this.running=new Set();this.activeSearches=0;this.operator=new OperatorWorkflow(this);this.health=new ConnectionHealth(this);
 }
 close(){this.db.close();}
 publish(accountId,websiteId,{evidenceRef,mediaDisplayApproved=false,trackingApproved=false,pilotReviewId=null},actor){
  this.accounts.admin(actor);if(this.supplierIdentityCheck&&!this.supplierIdentityCheck(accountId))throw fail('Supplier must verify their company email before publishing',403);if(typeof evidenceRef!=='string'||!evidenceRef.trim())throw fail('Operator evidence required');
  const site=this.siteReader(accountId,websiteId);if(!site?.setup)throw fail('Saved website setup required');
  const config=site.setup.connectionDraft,existing=this.db.prepare('SELECT account_id FROM commerce_connections WHERE id=?').get(config.id);if(existing&&existing.account_id!==accountId)throw fail('Connection id belongs to another supplier',409);
  const account=this.accounts.account(accountId),accountSite=this.accounts.sites(account).find(s=>new URL(s.url).origin===new URL(site.url).origin);
  if(!accountSite||config.ownerAccountId!==accountId||new URL(config.baseUrl).origin!==new URL(site.url).origin)throw fail('Website and approved API identity mismatch');
  if(pilotReviewId){if(trackingApproved||!this.operator.allowed(pilotReviewId,accountId,websiteId))throw fail('An active read-only pilot approval is required',403);}else if(this.accounts.connectionAccess(accountId,config.id).status!=='active'||!this.accounts.connectionAccess(accountId,config.id).connectionAccepted)throw fail('Account, agreement, collection and connection approval required',403);
  const test=this.dashboard.connectionSites(accountId,{websites:[site]})[0].test;if(test?.status!=='search_reachable')throw fail('A current successful search test is required');
  const publicConfig={...config,enabled:true,mediaDisplayApproved,trackingApproved,pilotReviewId,mode:pilotReviewId?'pilot_read_only':'commerce',authorization:{approved:true,approvedBy:actor.id,evidenceRef}};
  this.driverFactory(publicConfig,{env:config.tokenEnv?{[config.tokenEnv]:this.dashboard.secret(accountId,websiteId)}:{},accountAccess:async()=>this.accounts.connectionAccess(accountId,config.id),http:this.http});
  this.db.prepare('INSERT INTO commerce_connections VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET account_id=excluded.account_id,website_id=excluded.website_id,account_website_id=excluded.account_website_id,country=excluded.country,area=excluded.area,enabled=1,config=excluded.config,fingerprint=excluded.fingerprint,approved_by=excluded.approved_by,evidence=excluded.evidence').run(config.id,accountId,websiteId,accountSite.id,config.supplierCountry,normal(config.supplierArea),1,JSON.stringify(publicConfig),this.dashboard.fingerprint({...site,accountId}),actor.id,evidenceRef);
  return {id:config.id,published:true,trackingApproved,mode:pilotReviewId?'pilot_read_only':'commerce'};
 }
 invalidate(accountId){this.db.prepare('UPDATE commerce_connections SET enabled=0 WHERE account_id=?').run(accountId);}
 invalidateWebsite(accountId,websiteId){this.db.prepare('UPDATE commerce_connections SET enabled=0 WHERE account_id=? AND website_id=?').run(accountId,websiteId);}
 state(accountId,websiteId){const row=this.db.prepare('SELECT * FROM commerce_connections WHERE account_id=? AND website_id=? AND enabled=1').get(accountId,websiteId),review=this.operator.current(accountId,websiteId);const reviewStatus=this.operator.status(review);if(!row)return review?{live:false,...reviewStatus,mode:review.mode}:null;const config=JSON.parse(row.config);const health=this.health.view(row.id,row.fingerprint);return {live:!!this.current(row)&&health.status!=='unavailable',health,trackingApproved:config.trackingApproved===true,mode:config.mode||'commerce',...(reviewStatus||{reviewStatus:null})};}
 accessFor(row){const config=JSON.parse(row.config);if(config.pilotReviewId){return this.operator.allowed(config.pilotReviewId,row.account_id,row.website_id)?{id:row.account_id,status:'pilot_read_only',readOnly:true,connectionAccepted:true}:{id:row.account_id,status:'disabled',connectionAccepted:false};}return this.accounts.connectionAccess(row.account_id,row.id);}
 current(row){try{if(this.supplierIdentityCheck&&!this.supplierIdentityCheck(row.account_id))return null;const site=this.siteReader(row.account_id,row.website_id);if(!site||this.dashboard.fingerprint({...site,accountId:row.account_id})!==row.fingerprint)return null;const access=this.accessFor(row);if(!['active','pilot_read_only'].includes(access.status)||!access.connectionAccepted)return null;return site;}catch{return null;}}
 driver(row){const config=JSON.parse(row.config),secret=config.tokenEnv?this.dashboard.secret(row.account_id,row.website_id):null;if(config.tokenEnv&&!secret)return null;const driver=this.driverFactory(config,{http:this.http,env:config.tokenEnv?{[config.tokenEnv]:secret}:{},accountAccess:async()=>this.current(row)?this.accessFor(row):{id:row.account_id,status:'disabled',connectionAccepted:false}});return driver;
 }
 async search(request,owner){validateRequest(request);if(typeof owner!=='string'||owner.length<20)throw fail('Search session required');if(this.activeSearches>=8)throw fail('Search capacity reached',429);this.activeSearches++;
  try{const country=request.scope==='foreign'?request.supplierCountry:request.buyerCountry;
   const routed=this.routing.query(request),rows=routed.rows;
   const eligible=rows.filter(row=>{const config=JSON.parse(row.config),health=this.db.prepare('SELECT * FROM commerce_health WHERE id=?').get(row.id);return config.categories.includes(request.category)&&this.current(row)&&!(health?.paused_until>this.clock());});
   const counts=new Map(),selected=[];for(const row of eligible){const count=counts.get(row.account_id)||0;if(count>=2)continue;counts.set(row.account_id,count+1);selected.push(row);if(selected.length===12)break;}
   const observedAt=this.clock(),drivers=selected.map(row=>this.driver(row)).filter(Boolean),result=await retrieve(request,drivers,{timeoutMs:this.deadlineMs});
   for(const attempt of result.attempts){const row=selected.find(row=>row.id===attempt.driver);if(row)this.health.observe(row,attempt.status,observedAt);}
   this.db.prepare('DELETE FROM commerce_offers WHERE expires<?').run(this.clock());
   for(const bucket of result.comparisons)for(const offer of bucket.offers){const row=selected.find(r=>r.id===offer.source.connectionId);if(!row)continue;const token=randomBytes(32).toString('hex');this.db.prepare('INSERT INTO commerce_offers VALUES(?,?,?,?)').run(hash(token),owner,JSON.stringify({offer,rowId:row.id,request:{quantity:request.quantity,mode:request.mode,category:request.category},retrievedAt:this.clock()}),this.clock()+600000);offer.offerToken=token;offer.attributionAvailable=JSON.parse(row.config).trackingApproved===true;offer.pilotReadOnly=JSON.parse(row.config).mode==='pilot_read_only';if(offer.pilotReadOnly)offer.actions=[];}
   result.registry={selected:drivers.length,eligibleWithinWindow:eligible.length,candidateWindow:100,maximumConnections:12,routingMode:routed.groups.mode,requestedGroups:routed.groups.ids,registryIndex:'category_group_and_location',groupMatchIsNotStockConfirmation:true,exhaustive:false};return result;
  }finally{this.activeSearches--;}
 }
 offer(token,owner){if(!/^[a-f0-9]{64}$/.test(token||''))throw fail('Offer not found',404);const record=this.db.prepare('SELECT * FROM commerce_offers WHERE token_hash=? AND owner=? AND expires>=?').get(hash(token),owner,this.clock());if(!record)throw fail('Offer expired; search again',404);return JSON.parse(record.data);}
 async buyerDetails(token,owner){const saved=this.offer(token,owner);const row=this.db.prepare('SELECT * FROM commerce_connections WHERE id=? AND enabled=1').get(saved.rowId);if(!row||!this.current(row))throw fail('Supplier connection is no longer available',409);const context=await this.questionContext(saved);if(!this.current(row))throw fail('Supplier connection is no longer available',409);const config=JSON.parse(row.config);return buyerOfferDetails(context,this.accounts.publicSupplierReviews(row.account_id),{checkoutAvailable:config.mode!=='pilot_read_only'&&config.trackingApproved===true});}
 async questionContext(saved){const row=this.db.prepare('SELECT * FROM commerce_connections WHERE id=? AND enabled=1').get(saved.rowId);if(!row||!this.current(row))throw fail('Supplier connection is no longer available',409);const driver=this.driver(row);if(!driver.capabilities.knowledge||typeof driver.knowledge!=='function')return {...saved.offer,supplierKnowledge:[],supplierKnowledgeStatus:'not_configured'};try{const facts=await driver.knowledge({signal:AbortSignal.timeout(this.deadlineMs)});return {...saved.offer,supplierKnowledge:facts,supplierKnowledgeStatus:facts.length?'available':'empty'};}catch{return {...saved.offer,supplierKnowledge:[],supplierKnowledgeStatus:'unavailable'};}}
 async handoff({offerToken,confirm,buyerAccountId},owner){if(confirm!==true)throw fail('Buyer confirmation required');if(!buyerAccountId)throw fail('Buyer sign-in required before handoff',401);const saved=this.offer(offerToken,owner),row=this.db.prepare('SELECT * FROM commerce_connections WHERE id=? AND enabled=1').get(saved.rowId);if(!row||!this.current(row))throw fail('Supplier connection is no longer available',409);const config=JSON.parse(row.config);if(config.mode==='pilot_read_only')throw fail('Read-only pilots cannot start checkout, booking or referral handoffs',403);if(!config.trackingApproved)throw fail('Supplier checkout attribution is not enabled; request support',409);
  // Repeat the bounded supplier query and require the same identity and displayed price.
  const refreshDriver=this.driver(row);const refreshed=refreshDriver.capabilities.detailLookup?{listings:[await refreshDriver.getOffer(saved.offer,{signal:AbortSignal.timeout(this.deadlineMs)})]}:await refreshDriver.search({...saved.request,transaction:saved.offer.transaction,searchPhrase:saved.offer.title},{signal:AbortSignal.timeout(this.deadlineMs)});const current=refreshed.listings.find(item=>item.id===saved.offer.id);if(current?.attributes?.stock?.value===false||current?.attributes?.availability?.value===false||current?.purchaseEligibility==='not_purchasable')throw fail('Offer is no longer available',409);if(!current||JSON.stringify(current.price)!==JSON.stringify(saved.offer.price))throw fail('The offer changed; search and review it again',409);
  if(current.missingSourceFields?.includes('purchase_page_url'))throw fail('Supplier product page is not published; checkout handoff is unavailable',409);
  const destination=approvedUrl(current.actions?.find(a=>a.type==='checkout_handoff'||a.type==='booking_handoff'||a.type==='quote_request_handoff')?.url||current.source.url);if(destination.origin!==new URL(config.baseUrl).origin)throw fail('Handoff destination requires separate operator approval',403);
  const account=this.accounts.account(row.account_id),agreement=structuredClone(this.accounts.agreementForWebsite(row.account_id,row.website_id)),fingerprint=this.accounts.agreementFingerprint(row.account_id,row.website_id),reference=randomBytes(32).toString('hex');
  const record={accountId:row.account_id,connectionId:row.id,websiteId:row.website_id,buyerAccountId,offer:current,request:saved.request,agreement,fingerprint,issuedAt:this.clock(),destination:destination.href};
  this.db.prepare('INSERT INTO commerce_referrals VALUES(?,?,?,?,?)').run(hash(reference),owner,row.account_id,JSON.stringify(record),this.clock()+30*86400000);destination.searchParams.set('agentibe_ref',reference);
  return {url:destination.href,reference,expiresAt:new Date(this.clock()+30*86400000).toISOString(),notice:'Supplier handoff, not a payment or reservation.'};
 }
 referral(reference,accountId){if(!/^[a-f0-9]{64}$/.test(reference||''))throw fail('Invalid referral');const row=this.db.prepare('SELECT data FROM commerce_referrals WHERE token_hash=? AND account_id=? AND expires>=?').get(hash(reference),accountId,this.clock());if(!row)throw fail('Referral is unknown or expired');return JSON.parse(row.data);}
 /** Only a configured payment integration calls this after verifying its provider's evidence. */
 async paymentEvent(event,integration){if(!integration?.accountId||!integration.provider)throw fail('Payment integration required',403);const accountId=integration.accountId,actor={role:'integration',id:'payment:'+integration.provider,accountId};
  if(event.type==='sale.paid'){const context=this.referral(event.reference,accountId);if(event.currency!==context.offer.price.currency)throw fail('Payment currency differs from reviewed offer');if(typeof event.transactionId!=='string'||!event.transactionId.trim()||typeof event.orderId!=='string'||!event.orderId.trim())throw fail('Payment and order references required');if(context.expectedEligibleMinor!==undefined&&event.eligibleMinor!==context.expectedEligibleMinor)throw fail('Paid subtotal differs from accepted quotation');integer(event.totalMinor,'Paid total');integer(event.eligibleMinor,'Eligible subtotal');if(event.totalMinor===0||event.eligibleMinor>event.totalMinor)throw fail('Invalid paid amount');
   if(!Array.isArray(event.lines)||event.lines.length!==1)throw fail('Each referral currently supports one selected offer line');const line=event.lines[0],productId=context.offer.identity?.productId||context.offer.id;if(line.productId!==productId||line.quantity!==context.request.quantity)throw fail('Paid product or quantity differs from referral');
   const rules=context.agreement.rules?.filter(r=>r.websiteId===context.websiteId&&r.category===context.request.category);let rule;if(rules){const groups=context.request.category==='services'?context.offer.serviceGroupIds:context.offer.productGroupIds;const matches=rules.filter(r=>!r.groupId||groups?.includes(r.groupId));if(matches.length!==1)throw fail('Paid offering needs unambiguous agreement classification');rule=matches[0];}
   const mapped={eventId:integration.provider+':payment:'+event.transactionId,orderId:event.orderId,referralId:hash(event.reference),buyerAccountId:context.buyerAccountId,currency:event.currency,totalMinor:event.totalMinor,eligibleMinor:event.eligibleMinor,evidenceRef:integration.provider+':'+event.transactionId,agreementFingerprint:context.fingerprint,lines:[{productId,title:context.offer.title,variant:context.offer.identity?.variantId||null,quantity:line.quantity,lineId:line.lineId||'selected-offer',websiteId:context.websiteId,category:context.request.category,groupId:rule?.groupId??null,mode:context.request.mode,eligibleMinor:event.eligibleMinor}]};
   return this.accounts.recordPaidSale(accountId,mapped,actor,{agreementSnapshot:context.agreement,agreementFingerprint:context.fingerprint});
  }
  if(event.type==='sale.refunded')return this.accounts.refund(accountId,event.orderId,{eventId:integration.provider+':refund:'+event.transactionId,eligibleRefundMinor:event.eligibleRefundMinor,lineRefunds:event.lineRefunds,evidenceRef:integration.provider+':'+event.transactionId},actor);
  if(event.type==='commission.collected'||event.type==='commission.reversed')return this.accounts.recordCommissionPayment(accountId,event.orderId,{eventId:integration.provider+':'+event.type+':'+event.transactionId,type:event.type==='commission.collected'?'collection':'reversal',currency:event.currency,amountMinor:event.amountMinor,provider:integration.provider,transactionRef:event.transactionId,evidenceRef:integration.provider+':'+event.transactionId},actor);
  throw fail('Unsupported verified payment event');
 }
}

/** Gateway for an operator-configured trusted payment bridge, NOT a supplier-reported paid flag. */
export function verifyPaymentEnvelope(raw,{timestamp,signature},secret,now=Date.now()){
 if(typeof secret!=='string'||secret.length<32)throw fail('Payment integration is not configured',503);
 if(!/^\d{10}$/.test(String(timestamp||''))||Math.abs(now/1000-Number(timestamp))>300||!/^[a-f0-9]{64}$/.test(signature||''))throw fail('Invalid payment signature',401);
 const expected=createHmac('sha256',secret).update(String(timestamp)+'.').update(raw).digest();if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))throw fail('Invalid payment signature',401);
 try{return JSON.parse(raw);}catch{throw fail('Invalid event JSON');}
}
