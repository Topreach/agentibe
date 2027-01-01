import {normalizeRfq,enquiryReference} from './bulk-rfq.mjs';
import {enquiryCommand} from './enquiry-command.mjs';
import{randomUUID}from'node:crypto';
const message=value=>{if(typeof value!=='string'||!value.trim()||value.length>3000)throw Error('Write a message of 1–3,000 characters');return value.trim();};
const visible=e=>({id:e.id,reference:e.reference||enquiryReference(e.id),rfq:e.rfq||null,introducedAt:e.introducedAt||e.at,supplierName:e.supplierName||'Supplier',offerTitle:e.offerTitle||'Selected offer',description:e.description,status:e.status,messages:e.messages||[],at:e.at,updatedAt:e.updatedAt||e.at});
export function buyerEnquiries(dashboard,buyerId){return dashboard.db.prepare("SELECT data FROM dashboard_records WHERE kind='enquiry' AND json_extract(data,'$.buyerAccountId')=? ORDER BY rowid DESC LIMIT 100").all(buyerId).map(r=>visible(JSON.parse(r.data)));}
export function buyerEnquiriesPage(dashboard,buyerId,cursor=null){
 if(cursor!==null&&(!/^[1-9]\d{0,15}$/.test(String(cursor))||!Number.isSafeInteger(Number(cursor))))throw Object.assign(Error('Invalid conversation page cursor.'),{status:400});
 const rows=dashboard.db.prepare("SELECT rowid,data FROM dashboard_records WHERE kind='enquiry' AND json_extract(data,'$.buyerAccountId')=?"+(cursor?' AND rowid<?':'')+' ORDER BY rowid DESC LIMIT 26').all(buyerId,...(cursor?[Number(cursor)]:[]));const selected=rows.slice(0,25);return {enquiries:selected.map(r=>visible(JSON.parse(r.data))),page:{hasMore:rows.length>25,nextCursor:rows.length>25?String(selected.at(-1).rowid):null}};
}
export function buyerEnquiryAction(dashboard,buyerId,input,context={}){return enquiryCommand(dashboard,'buyer:'+buyerId,input,()=>applyBuyerEnquiryAction(dashboard,buyerId,input,context),visible);}
function applyBuyerEnquiryAction(dashboard,buyerId,input,{runtime,owner}={}){
 if(input.confirm!==true)throw Error('Confirm sending this message to the supplier');const text=message(input.message);
 if(input.action==='create'){
 const saved=runtime.offer(input.offerToken,owner),connection=runtime.db.prepare('SELECT * FROM commerce_connections WHERE id=? AND enabled=1').get(saved.rowId);if(!connection||!runtime.current(connection))throw Error('Supplier connection is no longer available');if(JSON.parse(connection.config).mode==='pilot_read_only')throw Error('This supplier is in a read-only pilot; enquiries are unavailable');
 const existing=dashboard.db.prepare("SELECT data FROM dashboard_records WHERE account_id=? AND kind='enquiry' AND json_extract(data,'$.buyerAccountId')=? AND json_extract(data,'$.websiteId')=? AND json_extract(data,'$.offerKey')=? LIMIT 1").get(connection.account_id,buyerId,connection.website_id,saved.offer.id);const rfq=normalizeRfq(input.rfq,saved.request||{});if(existing){const value=JSON.parse(existing.data);if(rfq&&JSON.stringify(value.rfq)!==JSON.stringify(rfq))throw Object.assign(Error('A conversation already exists for this offer. Send revised requirements in that conversation.'),{status:409});return visible(value);}const recent=dashboard.db.prepare("SELECT count(*) AS count FROM dashboard_records WHERE kind='enquiry' AND json_extract(data,'$.buyerAccountId')=? AND json_extract(data,'$.at')>?").get(buyerId,new Date(Date.now()-3600000).toISOString());if(recent.count>=10)throw Error('Please wait before creating more enquiries');
 const now=dashboard.clock(),enquiryId=randomUUID(),item=dashboard.put(connection.account_id,'enquiry',{id:enquiryId,reference:enquiryReference(enquiryId),introducedAt:now,rfq,agreementFingerprintAtIntroduction:runtime.accounts?.agreementFingerprint?.(connection.account_id,connection.website_id)||null,sourceId:'buyer:'+randomUUID(),buyerAccountId:buyerId,connectionId:connection.id,offerSnapshot:structuredClone(saved.offer),requestSnapshot:structuredClone(saved.request),websiteId:connection.website_id,offerKey:saved.offer.id,offerTitle:saved.offer.title||'Selected offer',supplierName:saved.offer.supplier?.name||'Supplier',description:text,quantity:String(saved.request?.quantity||'To confirm'),status:'awaiting_supplier',messages:[{role:'buyer',message:text,at:now}],at:now,updatedAt:now});dashboard.notice(connection.account_id,'New buyer enquiry',text.slice(0,180),'enquiry-notice:'+item.id,{websiteId:connection.website_id});runtime?.notifyConnection?.(connection.id,'enquiry.created',{enquiryId:item.id,offerId:saved.offer.id,websiteId:connection.website_id})?.catch?.(()=>{});return visible(item);
 }
 if(input.action!=='reply')throw Error('Unsupported enquiry action');const row=dashboard.db.prepare("SELECT account_id,data FROM dashboard_records WHERE id=? AND kind='enquiry' AND json_extract(data,'$.buyerAccountId')=?").get(input.id,buyerId);if(!row)throw Error('Enquiry not found');const item=appendEnquiryMessage(dashboard,row.account_id,input.id,{role:'buyer',message:text,at:dashboard.clock()},'awaiting_supplier',buyerId);dashboard.notice(row.account_id,'Buyer replied',text.slice(0,180));return visible(item);
}
export function supplierEnquiryReply(dashboard,id,input,actor){dashboard.owner(id,actor);if(input.confirm!==true)throw Error('Confirm sending this reply to the buyer');return enquiryCommand(dashboard,'supplier:'+id+':'+actor.id,input,()=>appendEnquiryMessage(dashboard,id,input.enquiryId,{role:'supplier',message:message(input.message),at:dashboard.clock()},'awaiting_buyer'));}

// Append inside a single SQL statement: concurrent writers cannot overwrite a reply.
function appendEnquiryMessage(dashboard,accountId,id,entry,status,buyerId=null){
 const row=dashboard.db.prepare(`UPDATE dashboard_records SET data=json_set(data,
 '$.messages',json_insert(COALESCE(json_extract(data,'$.messages'),'[]'),'$[#]',json(?)),
 '$.status',?,'$.updatedAt',?) WHERE id=? AND account_id=? AND kind='enquiry'
 AND json_extract(data,'$.buyerAccountId') IS NOT NULL
 AND (? IS NULL OR json_extract(data,'$.buyerAccountId')=?)
 AND COALESCE(json_array_length(data,'$.messages'),0)<100 RETURNING data`).get(JSON.stringify(entry),status,entry.at,id,accountId,buyerId,buyerId);
 if(!row){const existing=dashboard.db.prepare("SELECT data FROM dashboard_records WHERE id=? AND account_id=? AND kind='enquiry' AND (? IS NULL OR json_extract(data,'$.buyerAccountId')=?)").get(id,accountId,buyerId,buyerId);if(existing&&JSON.parse(existing.data).buyerAccountId)throw Error('This conversation has reached its message limit');throw Error('A linked buyer enquiry was not found');}
 const item=JSON.parse(row.data);dashboard.queueRecordEvent(accountId,'enquiry',item);return item;
}
