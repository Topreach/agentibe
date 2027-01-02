import {websiteIdentity} from '../website-identity.mjs';
import {createHash,randomUUID} from 'node:crypto';
import {SharedNotifications} from './notifications.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const text=(value,label,max=3000)=>{if(typeof value!=='string'||!value.trim()||value.length>max||value.includes('\0'))throw fail(label+' is required.');return value.trim();};
const ident=value=>{if(typeof value!=='string'||!/^[-a-zA-Z0-9_:.]{1,160}$/.test(value))throw fail('Invalid record reference.');return value;};
const hash=value=>createHash('sha256').update(value).digest('hex');
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const closed=value=>['closed','resolved','cancelled'].includes(value);
const areas={support:['supplier_support','buyer_support'],complaints:['buyer_support'],queries:['supplier_admin_case'],audit:['admin_audit'],supplier_audit:[]};
const permission={support:'support',complaints:'complaints',queries:'queries',audit:'audit',supplier_audit:'audit'};
function paging({cursor=null,limit=25}={}){if(!Number.isInteger(limit)||limit<1||limit>50||cursor!==null&&(!/^[1-9]\d{0,18}$/.test(cursor)||BigInt(cursor)>9223372036854775807n))throw fail('Invalid support page.');return {cursor,limit};}
/** Shared in-app support only. No email delivery or private chat forwarding. */
export class SharedSupport {
 constructor({store,adminAuth,buyers,accounts}){Object.assign(this,{store,adminAuth,buyers,accounts});this.notices={buyer:new SharedNotifications(store,{role:'buyer'}),supplier:new SharedNotifications(store)};}
 async row(client,domain,tenant,id,lock=false){return (await client.query('SELECT id,revision,data FROM agentibe_shared_documents WHERE domain=$1 AND tenant_id=$2 AND id=$3'+(lock?' FOR UPDATE':''),[domain,tenant,id])).rows[0]||null;}
 async operator(token,area,write=false,client=this.store.pool){
  const user=await this.adminAuth.session(token,{client});if(!user)throw fail('Private admin sign-in required.',401);
  // Lock the identity during writes so revocation cannot race a committed reply.
  const current=write?(await this.adminAuth.row('admin_identity',user.id,client,true))?.data:user;
  if(!current?.active||current.version!==user.version||!this.adminAuth.publicUser(current).permissions.includes(area)||write&&current.operatorRole==='auditor')throw fail('Your operator role does not permit this action.',403);return current;
 }
 async command(client,tenant,input,operation){
  if(typeof input.requestId!=='string'||!/^[-a-zA-Z0-9_]{16,100}$/.test(input.requestId))throw fail('A support request identifier is required.');
  const fingerprint=hash(JSON.stringify(canonical(input)));
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['support-command:'+tenant+':'+input.requestId]);
  const previous=await this.row(client,'support_command',tenant,input.requestId);
  if(previous){if(previous.data.fingerprint!==fingerprint)throw fail('Request identifier already used for another action.',409);return previous.data.result;}
  const quota=(await client.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '15 minutes') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '15 minutes' ELSE agentibe_auth_limits.until_at END RETURNING count",[hash('support:'+tenant)])).rows[0];if(quota.count>120)throw fail('Too many support updates. Retry later.',429);
  const result=await operation();await this.store.put('support_command',tenant,input.requestId,{fingerprint,result},{client});return result;
 }
 async adminPage(token,area,options={}){
  if(!Object.hasOwn(areas,area))throw fail('Choose a supported inbox.');await this.operator(token,permission[area]);const {cursor,limit}=paging(options);
  if(area==='supplier_audit')return this.supplierAuditPage({cursor,limit});
  if(area==='audit')return this.administratorAuditPage({cursor,limit,activity:options.activity||'all'});
  const rows=(await this.store.pool.query("SELECT sequence,domain,tenant_id,id,revision,data FROM agentibe_shared_documents WHERE domain=ANY($1::text[]) AND ($2::bigint IS NULL OR sequence<$2) AND ($3::text IS NULL OR COALESCE(data->>'type'='complaint',false)=$3::boolean) ORDER BY sequence DESC LIMIT $4",[areas[area],cursor,area==='complaints'?'true':area==='support'?'false':null,limit+1])).rows;

  return {items:rows.slice(0,limit).map(row=>({...row.data,id:row.id,tenantId:row.tenant_id,revision:row.revision,channel:row.domain==='buyer_support'?'buyer':'supplier',supplierId:row.domain==='supplier_support'?row.tenant_id:row.data.supplierId||null,supplierAccountId:row.domain==='supplier_admin_case'?row.tenant_id:undefined})),page:{hasMore:rows.length>limit,nextCursor:rows.length>limit?rows[limit-1].sequence:null,limit}};
 }
 async administratorAuditPage({cursor,limit,activity}){if(!['all','changes','security'].includes(activity))throw fail('Choose a supported activity view.');const routine=['password_verified','mfa_verified','stepup_verified'],security=[...routine,'factor_rejected','password_changed','authenticator_enabled','authenticator_replaced','authenticator_replacement_started','recovery_code_used','recovery_codes_rotated','other_sessions_revoked','operator_provisioned','operator_updated'];const rows=(await this.store.pool.query("SELECT id,sequence,data FROM agentibe_shared_documents WHERE domain='admin_audit' AND ($1::bigint IS NULL OR sequence<$1) AND ($2::text='all' OR ($2='changes' AND NOT(COALESCE(data->>'action','')=ANY($3::text[]))) OR ($2='security' AND data->>'action'=ANY($4::text[]))) ORDER BY sequence DESC LIMIT $5",[cursor,activity,routine,security,limit+1])).rows,actors=await this.auditActors(rows.slice(0,limit));return {items:rows.slice(0,limit).map(row=>({id:row.id,at:row.data.at,action:row.data.action,actorId:row.data.actorId,actorLabel:actors.get(row.data.actorId)||'Administrator',target:row.data.target,source:'administrator'})),page:{hasMore:rows.length>limit,nextCursor:rows.length>limit?rows[limit-1].sequence:null,limit},activity};}
 async auditActors(rows){const ids=[...new Set(rows.map(row=>row.data.actorId).filter(value=>typeof value==='string'))];if(!ids.length)return new Map();const result=await this.store.pool.query("SELECT id,data->>'email' AS email FROM agentibe_shared_documents WHERE domain='admin_identity' AND tenant_id='admin' AND id=ANY($1::text[])",[ids]);return new Map(result.rows.map(row=>[row.id,row.email]));}
 async supplierAuditPage({cursor,limit}){const rows=(await this.store.pool.query("SELECT a.id,a.sequence,a.supplier_id,a.data,s.data->'profile'->>'businessName' AS company_name FROM agentibe_account_audit a LEFT JOIN agentibe_supplier_accounts s ON s.id=a.supplier_id WHERE ($1::bigint IS NULL OR a.sequence<$1) ORDER BY a.sequence DESC LIMIT $2",[cursor,limit+1])).rows,actors=await this.auditActors(rows.slice(0,limit));return {items:rows.slice(0,limit).map(row=>({id:row.id,at:row.data.at,action:row.data.action,actorId:row.data.actorId,actorRole:row.data.role,actorLabel:actors.get(row.data.actorId)||(row.data.role==='supplier'?row.company_name:null)||'Recorded '+(row.data.role||'actor'),supplierId:row.supplier_id,supplierName:row.company_name||'Supplier account',source:'supplier_account'})),page:{hasMore:rows.length>limit,nextCursor:rows.length>limit?rows[limit-1].sequence:null,limit}};}
 async directory(token,role,{cursor=null,q='',limit=25}={}){
  if(!['supplier','buyer'].includes(role))throw fail('Choose a supplier or buyer directory.');await this.operator(token,role==='supplier'?'suppliers':'buyers');
  if(!Number.isInteger(limit)||limit<1||limit>50||cursor!==null&&(typeof cursor!=='string'||cursor.length>254||cursor.includes('\0'))||typeof q!=='string'||q.length>254||q.includes('\0'))throw fail('Invalid directory page.');q=q.trim().toLowerCase();
  const rows=(await this.store.pool.query("SELECT u.id,u.email,u.email_verified,u.created_at,u.registration,a.revision,a.data->>'status' AS status FROM agentibe_users u LEFT JOIN agentibe_supplier_accounts a ON a.id=u.id AND u.role='supplier' WHERE u.role=$1 AND ($2::text IS NULL OR u.email>$2) AND ($3::text='' OR u.email=$3) ORDER BY u.email LIMIT $4",[role,cursor,q,limit+1])).rows;
  const fields=['companyName','companyWebsite','representativeName','position','businessType','offerings','country','termsVersion','termsAcceptedAt'];
  return {items:rows.slice(0,limit).map(row=>({id:row.id,email:row.email,emailVerified:row.email_verified,createdAt:row.created_at.toISOString(),accountReferral:row.registration?.accountReferral?{code:row.registration.accountReferral.code,status:'pending_verification',confirmedAt:row.registration.accountReferral.confirmedAt}:null,...(role==='supplier'?{status:row.status||'registration_incomplete',accountRevision:row.revision||null,registration:Object.fromEntries(fields.map(key=>[key,row.registration?.[key]||null]))}:{})})),page:{hasMore:rows.length>limit,nextCursor:rows.length>limit?rows[limit-1].email:null,limit},searchMode:'exact_account_email'};
 }
 async adminAction(token,input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw fail('Choose a support action.');
  const area={reply:'support',query_supplier:'queries',resolve_query:'queries',supplier_status:'connections'}[input.action];if(!area)throw fail('This operational action is not connected.',503);
  return this.store.transaction(async client=>{
   const actor=await this.operator(token,area,true,client);
   return this.command(client,actor.id,input,async()=>{
    const now=new Date().toISOString();let result;
    if(input.action==='supplier_status'){
     if(!this.accounts)throw fail('Supplier restrictions are unavailable.',503);if(!['suspended','removed'].includes(input.status)||input.confirm!==true)throw fail('Confirm suspension or removal. Reinstatement needs a separate approval.');
     const session=await this.adminAuth.session(token,{client});if(!session||session.session.data.verifiedAt<await this.adminAuth.now(client)-300000)throw fail('Confirm your password and authenticator before restricting a supplier.',428);
     const tenant=ident(input.supplierId),reason=text(input.reason,'Decision and evidence summary');await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-moderation:'+tenant]);
     result=await this.accounts.unit(tenant,{writeAccount:true,client},async domain=>{
      const row=(await client.query('SELECT revision FROM agentibe_supplier_accounts WHERE id=$1',[tenant])).rows[0];if(!row||String(input.expectedRevision)!==row.revision)throw fail('Supplier record changed. Refresh before making a decision.',409);
      await domain.setStatus(tenant,input.status,reason,{id:actor.id,role:'admin'});
      if(input.status==='removed'&&this.lifecycle)await this.lifecycle.recordBlock(client,tenant,reason,actor);
      await client.query('UPDATE agentibe_supplier_connections SET enabled=false WHERE supplier_id=$1',[tenant]);await client.query('UPDATE agentibe_supplier_routing SET enabled=false WHERE connection_id IN(SELECT id FROM agentibe_supplier_connections WHERE supplier_id=$1)',[tenant]);
      await this.notices.supplier.schedule(tenant,'restriction-'+hash(actor.id+input.requestId),{title:'Agentibe account participation updated',message:'Your business participation is '+input.status+'. Contact Agentibe support to review the decision.'},{client});return {id:tenant,status:input.status};
     });
    }else if(input.action==='reply'){
     if(!['buyer','supplier'].includes(input.channel)||typeof input.close!=='boolean')throw fail('Choose the case channel and closure status.');
     const domain=input.channel+'_support',tenant=ident(input.tenantId),id=ident(input.id),row=await this.row(client,domain,tenant,id,true);if(!row)throw fail('Support case not found.',404);
     if(row.data.type==='complaint')await this.operator(token,'complaints',true,client);
     this.revision(row,input.expectedRevision);if(closed(row.data.status))throw fail('This case is closed.',409);
     const messages=row.data.messages||[];if(messages.length>=50)throw fail('This case reached its message limit.',409);
     const data={...row.data,messages:[...messages,{role:'admin',actorId:actor.id,message:text(input.message,'Reply'),at:now}],status:input.close?'closed':'awaiting_'+input.channel,updatedAt:now};
     const saved=await this.store.put(domain,tenant,id,data,{client,revision:row.revision});
     await this.notices[input.channel].schedule(tenant,'support-'+hash(actor.id+input.requestId),{title:'Agentibe replied to your support case',message:'Open your private support space to read the reply.'},{client});result={id,revision:saved.revision,status:data.status,email:this.mail?await this.mail.queueCaseReply({channel:input.channel,id,message:input.message},{client}):{queued:false}};
    }else if(input.action==='query_supplier'){
     const tenant=ident(input.supplierId);if(!(await client.query("SELECT 1 FROM agentibe_users WHERE id=$1 AND role='supplier'",[tenant])).rowCount)throw fail('Supplier not found.',404);
     let complaintId=null;if(input.complaintId){await this.operator(token,'complaints',true,client);const report=await this.row(client,'buyer_support',ident(input.buyerId),ident(input.complaintId),true);if(!report||report.data.type!=='complaint'||report.data.supplierId!==tenant)throw fail('The complaint is not linked to this supplier.',409);complaintId=report.id;}
     const id=randomUUID(),item={id,supplierAccountId:tenant,reason:text(input.reason,'Correction request'),responses:[],status:'awaiting_supplier',at:now,...(complaintId?{complaintId}:{})};
     const saved=await this.store.put('supplier_admin_case',tenant,id,item,{client});await this.notices.supplier.schedule(tenant,'query-'+hash(actor.id+input.requestId),{title:'Agentibe needs your response',message:'Open Support & admin queries to review a correction request.'},{client});result={id,revision:saved.revision,status:item.status};
    }else{
     const tenant=ident(input.tenantId),id=ident(input.id);await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['supplier-moderation:'+tenant]);const row=await this.row(client,'supplier_admin_case',tenant,id,true);if(!row)throw fail('Supplier query not found.',404);this.revision(row,input.expectedRevision);
     if(closed(row.data.status))throw fail('This query is already closed.',409);if(!['no_breach','warning','remediation_required'].includes(input.decision)||input.confirm!==true)throw fail('Confirm a supported resolution. Supplier restrictions require their own review.');
     const saved=await this.store.put('supplier_admin_case',tenant,id,{...row.data,status:'closed',decision:input.decision,resolution:text(input.reason,'Resolution reason'),resolvedAt:now,resolvedBy:actor.id},{client,revision:row.revision});
     const warning=input.decision==='warning'&&this.lifecycle?await this.lifecycle.confirmedWarning(client,tenant,actor):null;
     await this.notices.supplier.schedule(tenant,'query-resolution-'+hash(actor.id+input.requestId),{title:warning?(warning.blocked?'Supplier account blocked':'Formal supplier warning '+warning.confirmedWarnings+'/'+warning.warningLimit):'Agentibe reviewed your response',message:warning?(warning.blocked?'Your account was blocked after repeated confirmed warnings.':'A confirmed warning was recorded. Review the correction required in Support & admin queries.'):'Open your admin query to read the recorded resolution.'},{client});result={id,revision:saved.revision,status:'closed',...(warning?{warning}:{})};
    }
    await this.adminAuth.audit(client,actor.id,'support_'+input.action,result.id);return result;
   });
  });
 }
 revision(row,expected){if(!/^\d{1,18}$/.test(String(expected))||String(expected)!==row.revision)throw fail('This conversation changed. Refresh before replying.',409);}
 async buyerPage(user,options={}){
  if(user?.role!=='buyer')throw fail('Buyer sign-in required.',401);const {cursor,limit}=paging(options);
  const threads=await this.store.page('buyer_support',user.id,{cursor,limit});
  // The chooser is deliberately limited to purchase-linked suppliers, rather
  // than downloading the global supplier registry into every buyer session.
  const orders=(await this.store.pool.query('SELECT key,supplier_id,supplier_order_id FROM agentibe_orders WHERE buyer_id=$1 ORDER BY sequence DESC LIMIT 51',[user.id])).rows;
  const suppliers=(await this.store.pool.query("SELECT u.id,COALESCE(u.registration->>'companyName','Supplier') AS name FROM agentibe_users u WHERE role='supplier' AND EXISTS(SELECT 1 FROM agentibe_orders o WHERE o.buyer_id=$1 AND o.supplier_id=u.id) ORDER BY u.id LIMIT 51",[user.id])).rows;
  return {storage:'postgres',threads:threads.items.map(row=>({...row.data,id:row.id,revision:row.revision})),page:threads.page,orders:orders.slice(0,50).map(row=>({key:row.key,supplierId:row.supplier_id,orderId:row.supplier_order_id})),suppliers:suppliers.slice(0,50),choicesLimited:orders.length>50||suppliers.length>50,supplierReferenceSupported:true,supplierWebsiteSupported:true};
 }
 async buyerAction(user,input){
  if(user?.role!=='buyer')throw fail('Buyer sign-in required.',401);if(!input||typeof input!=='object'||Array.isArray(input)||!['open','reply'].includes(input.action))throw fail('Choose a support action.');
  return this.store.transaction(async client=>this.command(client,user.id,input,async()=>{
   if(!(await client.query("SELECT 1 FROM agentibe_users WHERE id=$1 AND role='buyer' FOR SHARE",[user.id])).rowCount)throw fail('Buyer account unavailable.',401);
   const now=new Date().toISOString();let result;
   if(input.action==='open'){
    if(!['support','complaint'].includes(input.type))throw fail('Choose a support case type.');let supplierId=input.supplierId?ident(input.supplierId):null,orderKey=input.orderKey?ident(input.orderKey):null;
    if(input.supplierWebsite){let key;try{key=websiteIdentity(text(input.supplierWebsite,'Supplier website',2048)).key;}catch{throw fail('Enter the supplier website as a valid HTTPS address.');}const match=(await client.query("SELECT w.supplier_id FROM agentibe_supplier_websites w JOIN agentibe_users u ON u.id=w.supplier_id AND u.role='supplier' WHERE w.website_key=$1",[key])).rows[0];if(!match)throw fail('This website has no registered supplier account.',404);if(supplierId&&supplierId!==match.supplier_id)throw fail('The selected supplier and website do not match.',409);supplierId=match.supplier_id;}
    if(orderKey){const order=(await client.query('SELECT supplier_id FROM agentibe_orders WHERE key=$1 AND buyer_id=$2 FOR SHARE',[orderKey,user.id])).rows[0];if(!order)throw fail('Order does not belong to this buyer.',403);if(supplierId&&supplierId!==order.supplier_id)throw fail('The order belongs to another supplier.',409);supplierId=order.supplier_id;}
    if(supplierId&&!(await client.query("SELECT 1 FROM agentibe_users WHERE id=$1 AND role='supplier'",[supplierId])).rowCount)throw fail('Supplier not found.',404);if(input.type==='complaint'&&!supplierId)throw fail('Choose a supplier or enter its Agentibe supplier reference.');
    const id=randomUUID(),item={id,type:input.type,subject:text(input.subject,'Subject',160),supplierId,orderKey,purchaseLinked:!!orderKey,status:'awaiting_support',openedAt:now,messages:[{role:'buyer',message:text(input.message,'Message'),at:now}]};const saved=await this.store.put('buyer_support',user.id,id,item,{client});result={id,status:item.status,revision:saved.revision};if(this.mail)result.email=await this.mail.acknowledge(client,{userId:user.id,id,subject:item.subject,type:item.type,channel:'buyer'});
   }else{
    const id=ident(input.id),row=await this.row(client,'buyer_support',user.id,id,true);if(!row)throw fail('Support case not found.',404);this.revision(row,input.expectedRevision);if(closed(row.data.status))throw fail('This case is closed.',409);if(row.data.messages.length>=50)throw fail('This case reached its message limit.',409);
    const item={...row.data,messages:[...row.data.messages,{role:'buyer',message:text(input.message,'Reply'),at:now}],status:'awaiting_support',updatedAt:now},saved=await this.store.put('buyer_support',user.id,id,item,{client,revision:row.revision});result={id,status:item.status,revision:saved.revision};
   }return result;
  }));
 }
}
