import {SharedWebsiteSetup} from './website-setup.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {SharedNotifications} from './notifications.mjs';
import {connectionRevision} from '../connection-revision.mjs';
import {referenceCommissionRates} from '../commission-rates.mjs';
import {apiUseAuthorization} from '../api-authorization.mjs';
import {validConnectionMethod} from '../connection-methods.mjs';
import {socialProfiles} from '../supplier-growth.mjs';
import {approvedUrl} from '../connections/transport.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const text=(value,label,max=3000)=>{if(typeof value!=='string'||!value.trim()||value.length>max||value.includes('\0'))throw fail(label+' is required.');return value.trim();};
const hash=value=>createHash('sha256').update(value).digest('hex');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const records={deliveryUpdates:['supplier_delivery','Fulfilment updates',true],reviewResponses:['supplier_review_response','Review responses',true],supportTickets:['supplier_support','Support cases',false],cases:['supplier_admin_case','Admin queries',false],growthReports:['supplier_growth_report','Business reports',false],competitionJobs:['supplier_competition_job','Comparison jobs',false],competitionReports:['supplier_competition_report','Comparison reports',false]};
const finances={orders:'Orders',reviews:'Reviews',commissionLedger:'Commission entries',commissionPayments:'Commission collections',supplierInvoices:'Commission invoices'};
const pageInput=(cursor,limit=25)=>{if(!Number.isInteger(limit)||limit<1||limit>100||cursor!==null&&(!/^[1-9]\d{0,18}$/.test(cursor)||BigInt(cursor)>9223372036854775807n))throw fail('Invalid dashboard page.');return {cursor,limit};};
export class SharedDashboard {
 constructor({store,accounts,drafts,auth,enquiries,quotations,registry,credentials,merchant=null}){Object.assign(this,{store,accounts,drafts,auth,enquiries,quotations,registry,credentials,merchant});this.websiteSetup=new SharedWebsiteSetup({store,drafts,accounts});this.notices=new SharedNotifications(store);this.buyerNotices=new SharedNotifications(store,{role:'buyer'});}
 actor(user){if(!user?.id||user.role!=='supplier')throw fail('Supplier sign-in required.',401);return {id:user.id,accountId:user.id,role:'supplier'};}
 automaticHandler(){return async(payload,context)=>{const user=await this.auth.user(context.tenantId),draft=user?.draft_token?await this.drafts.readOwned(user.draft_token,user.id):null;if(!draft)return context.commit(async()=>({status:'account_unavailable'}));const results=[];for(const site of draft.websites.filter(site=>site.setup&&(!payload.websiteId||site.id===payload.websiteId))){try{results.push({websiteId:site.id,...await this.registry.autoActivate(user.id,site.id)});}catch(error){if(![400,403,404,409].includes(error.status))throw error;results.push({websiteId:site.id,status:'setup_required',detail:error.message});}}return context.commit(async()=>({results}));};}
 async queueAutomatic(user,reason,websiteId=null){return this.store.enqueue(user.id,'connection_auto_activate',hash(reason+':'+(websiteId||'all')),{websiteId});}
 async draft(user){const draft=await this.drafts.readOwned(user.draft_token,user.id);if(!draft)throw fail('Supplier profile ownership is unavailable.',409);return draft;}
 async doc(client,domain,tenant,id,lock=false){return (await client.query('SELECT id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3'+(lock?' FOR UPDATE':''),[domain,tenant,id])).rows[0]||null;}
 async save(client,domain,tenant,id,data){const prior=await this.doc(client,domain,tenant,id,true);return this.store.put(domain,tenant,id,data,{client,revision:prior?.revision||'0'});}
 async command(user,input,operation){
  const actor=this.actor(user),requestId=input.requestId;
  if(typeof requestId!=='string'||!/^[-a-zA-Z0-9_]{16,100}$/.test(requestId))throw fail('A dashboard request identifier is required.');
  const fingerprint=hash(JSON.stringify(canonical([actor.id,input])));
  return this.store.transaction(async client=>{
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['dashboard-command:'+user.id+':'+requestId]);
   const prior=await this.doc(client,'supplier_command',user.id,requestId);
   if(prior){if(prior.data.fingerprint!==fingerprint)throw fail('This request identifier was already used for a different action.',409);return prior.data.result;}
   const result=await operation(client,requestId);
   await this.store.put('supplier_command',user.id,requestId,{fingerprint,result,at:new Date().toISOString()},{client});return result;
  });
 }
 async recordPage(user,name,{cursor=null,websiteId=null,limit=25}={}){
  const [domain,label,scoped]=records[name];pageInput(cursor,limit);const site=scoped?websiteId:null;
  const rows=(await this.store.pool.query("SELECT sequence,id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND ($3::bigint IS NULL OR sequence<$3) AND ($4::text IS NULL OR data->>'websiteId'=$4) ORDER BY sequence DESC LIMIT $5",[domain,user.id,cursor,site,limit+1])).rows;
  const total=(await this.store.pool.query("SELECT count(*)::text AS n FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND ($3::text IS NULL OR data->>'websiteId'=$3)",[domain,user.id,site])).rows[0].n;
  return {items:rows.slice(0,limit).map(row=>({...row.data,id:row.id,revision:row.revision})),meta:{label,total,returned:Math.min(rows.length,limit),hasMore:rows.length>limit,nextCursor:rows.length>limit?rows[limit-1].sequence:null}};
 }
 async connections(user,draft){
  const actor=this.actor(user),result=[];
  for(const site of draft.websites){
   const credential=await this.credentials.meta(user.id,site.id,actor),revision=connectionRevision({...site,accountId:user.id},credential.version);
   const tested=(await this.store.pool.query('SELECT data,created_at FROM agentibe_connection_tests WHERE supplier_id=$1 AND website_id=$2 AND revision=$3 ORDER BY created_at DESC LIMIT 1',[user.id,site.id,revision.id])).rows[0];
   const test=tested?{...tested.data.report,id:tested.data.id,websiteId:site.id,configurationRevision:revision.id,status:tested.data.report?.status||tested.data.status,stale:tested.data.status==='configuration_changed',sampleCount:tested.data.report?.sampleCount||0,sampleOffers:tested.data.report?.sampleOffers||[],at:tested.created_at.toISOString()}:null;
   const published=site.setup?.connectionDraft?.id?await this.registry.row(site.setup.connectionDraft.id):null;
   const owned=published?.supplier_id===user.id&&published.website_id===site.id?published:null,live=!!owned&&!!await this.registry.current(owned);
   const health=owned?(await this.store.pool.query('SELECT state,code,observed_at,last_success FROM agentibe_connection_health WHERE id=$1 AND revision=$2',[owned.id,revision.id])).rows[0]:null;
   const review=await this.doc(this.store.pool,'supplier_review_request',user.id,site.id);
   const complete=!!site.setup&&test?.status==='search_reachable'&&test.sampleCount>0&&!test.stale;
   result.push({id:site.id,url:site.url,identification:site.identification||null,connectionGuidance:site.connectionGuidance||null,apiAuthorization:site.apiAuthorization?{version:site.apiAuthorization.version,acceptedAt:site.apiAuthorization.acceptedAt}:null,configured:!!site.setup,revision,credential,test,connectionComplete:complete,live,mode:live?'commerce':null,status:live?'live':complete?'connected':site.setup?'configuration_saved':'not_configured',reviewStatus:live?'active':review?.data.revision===revision.id?(review.data.status||'pending_review'):null,health:health?{status:health.state,summary:health.state==='healthy'?'Catalogue API responded.':'Catalogue API needs attention.',checkedAt:health.observed_at.toISOString(),lastSuccessAt:health.last_success?.toISOString()||null}:null,agreement:await this.accounts.agreementForWebsite(user.id,site.id),commissionPolicy:await this.accounts.commissionPolicy(user.id,site.id)});
  }return result;
 }
 async view(user,params,currentToken){
  const actor=this.actor(user),draft=await this.draft(user),websiteId=params.get('enquiryWebsite')||null;
  const known=new Set(['enquiryWebsite','enquiryCursor',...Object.keys(records).map(name=>'page_'+name),...Object.keys(finances).map(name=>'page_'+name),'page_notifications']);
  if([...params.keys()].some(key=>!known.has(key)))throw fail('Unsupported dashboard page option.');
  if(websiteId&&!draft.websites.some(site=>site.id===websiteId))throw fail('Website does not belong to this supplier account.',403);
  const data={account:await this.accounts.account(user.id),commissionPolicy:await this.accounts.commissionPolicy(user.id,websiteId),referenceCommissionRates:referenceCommissionRates(),collectionPages:{},growth:{}};
  for(const [name,label] of Object.entries(finances)){
   const site=name==='supplierInvoices'?null:websiteId,related=site!==null&&name!=='orders',table={orders:'agentibe_orders',reviews:'agentibe_purchase_reviews',commissionLedger:'agentibe_commission_ledger',commissionPayments:'agentibe_commission_payments',supplierInvoices:'agentibe_supplier_invoices'}[name];
   const page=await this.accounts.page(user.id,name,actor,{cursor:params.get('page_'+name),websiteId:site});
   const total=(await this.store.pool.query('SELECT count(*)::text AS n FROM '+table+' t '+(related?'JOIN agentibe_orders o ON o.key=t.order_key AND o.supplier_id=t.supplier_id ':'')+'WHERE t.supplier_id=$1'+(site?' AND '+(name==='orders'?'t':'o')+'.website_id=$2':''),[user.id,...(site?[site]:[])])).rows[0].n;
   data[name]=page.items;data.collectionPages[name]={label,total,returned:page.items.length,...page.page};
  }
  for(const name of Object.keys(records)){const page=await this.recordPage(user,name,{cursor:params.get('page_'+name),websiteId});data.collectionPages[name]=page.meta;if(name==='growthReports')data.growth.reports=page.items;else if(name==='competitionJobs')data.growth.competitionJobs=page.items;else if(name==='competitionReports')data.growth.competitorReports=page.items;else data[name]=page.items;}
  const enquiry=await this.enquiries.page('supplier',user.id,{cursor:params.get('enquiryCursor'),websiteId});data.enquiries=enquiry.enquiries;data.enquiryPage=enquiry.page;data.quotations=await this.quotations.forSupplier(user.id,data.enquiries.map(row=>row.id),actor);
  const notices=await this.notices.page(user.id,{cursor:params.get('page_notifications')});data.notifications=notices.items.map(row=>({id:row.id,title:row.data.title,detail:row.data.message,read:row.data.read,at:row.data.createdAt,websiteId:row.data.websiteId||null}));
  const counts=(await this.store.pool.query("SELECT count(*)::text AS total,count(*) FILTER(WHERE data->>'read'='false')::text AS unread FROM agentibe_shared_documents WHERE domain='supplier_notification' AND tenant_id=$1",[user.id])).rows[0];
  data.collectionPages.notifications={label:'Notifications',total:counts.total,returned:data.notifications.length,...notices.page};
  const settings=await this.doc(this.store.pool,'supplier_settings',user.id,'current'),preferences=await this.doc(this.store.pool,'supplier_growth_preferences',user.id,'current');
  data.settings={...(settings?.data||{inApp:true,email:true}),revision:settings?.revision||'0'};data.growth.preferences={...(preferences?.data||{socialProfiles:{},monthlyAdvice:false}),revision:preferences?.revision||'0'};
  const rows=(await this.store.pool.query("SELECT currency,SUM((data->>'totalMinor')::numeric)::text AS sales,COALESCE(SUM((data->>'totalMinor')::numeric) FILTER(WHERE paid_at>=clock_timestamp()-interval '30 days'),0)::text AS recent,SUM(commission_minor)::text AS commission,count(*) FILTER(WHERE status NOT IN('refunded','completed') AND data->>'fulfillment' IS DISTINCT FROM 'confirmed')::text AS active FROM agentibe_orders WHERE supplier_id=$1 AND ($2::text IS NULL OR website_id=$2) GROUP BY currency ORDER BY currency",[user.id,websiteId])).rows;
  data.dashboardSummary={websiteId,sales:rows.map(row=>({currency:row.currency,minor:row.sales})),revenue30:rows.map(row=>({currency:row.currency,minor:row.recent})),commission:rows.map(row=>({currency:row.currency,minor:row.commission})),activeOrders:rows.reduce((sum,row)=>sum+Number(row.active),0),unreadNotifications:Number(counts.unread)};
  data.connections=await this.connections(user,draft);data.registration=await this.auth.registration(user.id);data.sessions=await this.auth.sessions(user.id,currentToken);data.merchantAttribution=this.merchant?await this.merchant.list(user.id):{events:[],candidates:[],configured:false};data.storage='postgres';const policy=await this.doc(this.store.pool,'admin_config','platform','supplier_policy');data.participation={warningLimit:policy?.data?.value?.warningLimit||3,confirmedWarnings:Number((await this.store.pool.query("SELECT count(*)::text AS n FROM agentibe_shared_documents WHERE domain='supplier_admin_case' AND tenant_id=$1 AND data->>'decision'='warning' AND data->>'status'='closed'",[user.id])).rows[0].n)};return data;
 }
 async changeCredential(user,site,input,actor){
  return this.store.transaction(async client=>{
   const options={expectedVersion:input.expectedVersion??null,client};
   const meta=input.action==='credential_save'?await this.credentials.save(user.id,site.id,input.secret,actor,options):await this.credentials.revoke(user.id,site.id,actor,options);
   await this.notices.schedule(user.id,'credential-'+meta.version,{title:meta.stored?'API credential updated':'API credential removed',message:meta.stored?'Run a new read-only test before requesting activation.':'Revoke the corresponding token on your website too.',websiteId:site.id},{client});return meta;
  });
 }
 async act(user,input){
  const actor=this.actor(user);if(!input||Array.isArray(input)||typeof input!=='object')throw fail('A dashboard action is required.');
  const draft=await this.draft(user),site=input.websiteId?draft.websites.find(site=>site.id===input.websiteId):null;
  if(input.websiteId&&!site)throw fail('Website does not belong to this supplier account.',403);
  if(input.action==='enquiry_reply')return this.enquiries.supplierReply(user.id,input,actor);
  if(input.action==='quote_send')return this.quotations.send(user.id,input,actor);
  if(input.action==='quote_withdraw')return this.quotations.withdraw(user.id,input,actor);
  if(input.action==='identify_website')return this.websiteSetup.identifyPublic(user,input);
  if(input.action==='save_capability_profile')return this.websiteSetup.saveCapabilities(user,input);
  if(['declare_offerings','confirm_platform'].includes(input.action))return this.websiteSetup.declare(user,input);
  if(input.action==='quote_draft')return this.command(user,input,client=>this.quotations.saveDraft(user.id,input,actor,{client}));
  if(input.action==='notification_read'){const row=await this.notices.markRead(user.id,input.id);return {id:row.id,read:true};}
  if(input.action==='commission_accept'){if(input.confirmCommission!==true)throw fail('Confirm the displayed commission terms.');const result=await this.accounts.acceptCommissionAgreement(user.id,{agreementFingerprint:input.agreementFingerprint,websiteId:site?.id||null},actor);await this.queueAutomatic(user,'commission:'+input.agreementFingerprint,site?.id||null);return result;}
  if(input.action==='billing_accept'){if(input.confirmBilling!==true)throw fail('Confirm the displayed billing terms.');const result=await this.accounts.acceptSupplierBilling(user.id,{termsFingerprint:input.termsFingerprint,agreementFingerprint:input.agreementFingerprint},actor);await this.queueAutomatic(user,'billing:'+input.termsFingerprint);return result;}
  if(input.action==='accept_api_authorization'){
   if(!site||input.confirmApiUse!==true||input.version!==apiUseAuthorization.version)throw fail('Confirm the displayed API-use permission for this website.');
   const result=site.apiAuthorization?.version===apiUseAuthorization.version?site.apiAuthorization:{...apiUseAuthorization,websiteId:site.id,website:site.url,acceptedBy:user.id,acceptedAt:new Date().toISOString()};
   if(!await this.drafts.record(user.draft_token,site.url,'apiAuthorization',result))throw fail('Website changed. Reload and retry.',409);return {version:result.version,acceptedAt:result.acceptedAt};
  }
  if(input.action==='select_connection_method'){
   if(!site||input.confirmMethod!==true||!validConnectionMethod(input.methodId))throw fail('Confirm a supported connection method.');
   const result={methodId:input.methodId,source:'supplier_selected',selectedAt:new Date().toISOString()};if(!await this.drafts.record(user.draft_token,site.url,'connectionGuidance',result))throw fail('Website changed.',409);return result;
  }
  if(['credential_save','credential_revoke','connection_test'].includes(input.action)){
   if(input.action==='credential_revoke'){if(!site)throw fail('Choose an owned website.',403);return this.changeCredential(user,site,input,actor);}
   if(!site?.setup)throw fail('Prepare this website connection first.',409);
   if(approvedUrl(site.setup.connectionDraft.baseUrl).origin!==approvedUrl(site.url).origin)throw fail('This connection requires separate API-origin approval.',403);
   if(site.apiAuthorization?.version!==apiUseAuthorization.version)throw fail('Authorise the displayed API use for this website.',403);
   if(input.action!=='credential_revoke')await this.accounts.requireCommissionAcceptance(user.id,actor,site.id);
   if(input.action==='credential_save')return this.changeCredential(user,site,input,actor);
   const result=await this.registry.runTest(user.id,site.id,input,actor);if(result.status==='passed'){try{result.activation=await this.registry.autoActivate(user.id,site.id);}catch(error){if(![400,403,409].includes(error.status))throw error;result.activation={status:'setup_required',detail:error.message};}}return result;
  }
  if(input.action==='request_pilot_review'){if(!site)throw fail('Choose a website.');return this.registry.autoActivate(user.id,site.id);}
  if(['growth_advice','competitor_research','competitor_status'].includes(input.action)){if(!this.research)throw fail('Research is unavailable.',503);return this.research.action(user,input);}
  return this.command(user,input,async(client,requestId)=>{
   const now=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now.toISOString();let result;
   if(input.action==='settings_save'||input.action==='growth_preferences'){
    const domain=input.action==='settings_save'?'supplier_settings':'supplier_growth_preferences',prior=await this.doc(client,domain,user.id,'current',true);
    if(String(input.expectedRevision??'0')!==String(prior?.revision||'0'))throw fail('Preferences changed in another session. Reload before saving.',409);
    let value;if(input.action==='settings_save'){if(typeof input.inApp!=='boolean'||typeof input.email!=='boolean')throw fail('Choose valid notification preferences.');value={inApp:input.inApp,email:input.email,updatedAt:now};}
    else{if(typeof input.monthlyAdvice!=='boolean'||input.monthlyAdvice&&input.confirmAI!==true)throw fail('Confirm whether aggregate activity may be used for monthly AI advice.');value={socialProfiles:socialProfiles(input.socialProfiles),monthlyAdvice:input.monthlyAdvice,...(input.monthlyAdvice?{aiConsentAt:now}:{}),updatedAt:now};}
    const saved=await this.store.put(domain,user.id,'current',value,{client,revision:prior?.revision||'0'});return {saved:true,revision:saved.revision};
   }
   if(input.action==='support_open'){
    const item={id:randomUUID(),subject:text(input.subject,'Subject',160),message:text(input.message,'Message'),messages:[],status:'awaiting_support',at:now};await this.save(client,'supplier_support',user.id,item.id,item);result={id:item.id,status:item.status,at:now};if(this.mail)result.email=await this.mail.acknowledge(client,{userId:user.id,id:item.id,subject:item.subject,channel:'supplier'});
   }else if(input.action==='support_reply'||input.action==='case_response'){
    const support=input.action==='support_reply',domain=support?'supplier_support':'supplier_admin_case',id=text(support?input.ticketId:input.caseId,'Case reference',160),row=await this.doc(client,domain,user.id,id,true);
    if(!row)throw fail('Support case not found.',404);if(['closed','resolved','cancelled'].includes(row.data.status))throw fail('This case is closed.',409);
    const item=row.data,field=support?'messages':'responses';if((item[field]||[]).length>=50)throw fail('This case has reached its message limit. Open a related case.',409);
    item[field]=[...(item[field]||[]),{role:'supplier',actorId:user.id,message:text(input.message,'Reply'),at:now}];item.status=support?'awaiting_support':'response_received';
    await this.store.put(domain,user.id,id,item,{client,revision:row.revision});result={id,status:item.status,at:now};
   }else if(input.action==='delivery_update'){
    const order=(await client.query('SELECT * FROM agentibe_orders WHERE key=$1 AND supplier_id=$2 FOR SHARE',[text(input.orderKey,'Order reference',160),user.id])).rows[0];if(!order)throw fail('Order not found.',404);if(order.status==='refunded')throw fail('Refunded orders cannot receive fulfilment updates.',409);
    if(!['preparing','dispatched','service_in_progress','supplier_reported_complete'].includes(input.status))throw fail('Choose a valid progress status.');
    const item={id:randomUUID(),websiteId:order.website_id,orderKey:order.key,status:input.status,note:text(input.note,'Update'),trackingUrl:input.trackingUrl?approvedUrl(input.trackingUrl).href:null,carrier:input.carrier?text(input.carrier,'Carrier',160):null,source:'supplier_reported',at:now};await this.save(client,'supplier_delivery',user.id,item.id,item);result={id:item.id,status:item.status,source:item.source};
    await this.buyerNotices.schedule(order.buyer_id,'supplier-progress-'+hash(requestId),{title:'Supplier progress reported',message:'Your supplier added a progress update. Independent completion confirmation remains separate.',...(order.website_id?{websiteId:order.website_id}:{})},{client});
   }else if(input.action==='review_response'){
    const review=(await client.query("SELECT * FROM agentibe_purchase_reviews WHERE id=$1 AND supplier_id=$2 AND status='published' FOR SHARE",[text(input.reviewId,'Review reference',160),user.id])).rows[0];if(!review)throw fail('Published review not found.',404);
    const order=(await client.query('SELECT website_id FROM agentibe_orders WHERE key=$1 AND supplier_id=$2',[review.order_key,user.id])).rows[0];
    const item={id:'reply:'+review.id,reviewId:review.id,websiteId:order.website_id,message:text(input.message,'Response'),status:'pending_moderation',at:now};await this.save(client,'supplier_review_response',user.id,item.id,item);result={id:item.id,status:item.status};
   }else if(input.action==='reported_sale_dispute'){
    const order=(await client.query('SELECT * FROM agentibe_orders WHERE key=$1 AND supplier_id=$2 FOR SHARE',[text(input.orderKey,'Order reference',160),user.id])).rows[0];if(!order)throw fail('Order not found.',404);
    if(order.data?.reportedBy!=='buyer'||order.data?.status!=='buyer_reported')throw fail('Unresolved buyer-reported purchase not found.',404);
    result=await this.accounts.disputeBuyerReport(user.id,order.data.supplierOrderId,{orderKey:order.key,reason:text(input.reason,'Dispute reason')},actor);
   }else throw fail('This dashboard action has not completed shared-runtime integration.',503);
   await this.notices.schedule(user.id,'dashboard-'+hash(requestId),{title:'Dashboard update saved',message:'Your update is available in your supplier workspace.'},{client});return result;
  });
 }
}
