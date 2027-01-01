import {createHash,randomBytes,randomUUID,createCipheriv,createDecipheriv} from 'node:crypto';
import {approvedUrl} from '../connections/transport.mjs';
import {SharedNotifications} from './notifications.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const identity=value=>{if(typeof value!=='string'||!value||value.length>160)throw fail('Invalid quotation identity.');return value;};
const uuid=value=>{if(typeof value!=='string'||! /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value))throw fail('Quotation not found.',404);return value;};
const version=quote=>hash(JSON.stringify([quote.id,quote.enquiryId,quote.amountMinor,quote.currency,quote.terms,quote.validUntil,quote.checkoutUrl,quote.agreementFingerprint]));
const publicQuote=quote=>({id:quote.id,enquiryId:quote.enquiryId,amountMinor:quote.amountMinor,currency:quote.currency,terms:quote.terms,validUntil:quote.validUntil,status:quote.status,version:quote.version||null,sentAt:quote.sentAt||null,acceptedAt:quote.acceptedAt||null,updatedAt:quote.updatedAt||null});
export const QUOTATION_SCHEMA=`
CREATE TABLE IF NOT EXISTS agentibe_quotations(
 sequence BIGSERIAL UNIQUE,id TEXT PRIMARY KEY,supplier_id TEXT NOT NULL,buyer_id TEXT NOT NULL,
 enquiry_id UUID NOT NULL REFERENCES agentibe_enquiries(id),connection_id TEXT NOT NULL REFERENCES agentibe_supplier_connections(id),
 website_id TEXT NOT NULL,status TEXT NOT NULL,valid_until TIMESTAMPTZ NOT NULL,data JSON NOT NULL,
 CHECK(status IN('draft_not_sent','sent','accepted','withdrawn')));
CREATE INDEX IF NOT EXISTS agentibe_quotations_supplier_page ON agentibe_quotations(supplier_id,sequence DESC);
CREATE INDEX IF NOT EXISTS agentibe_quotations_buyer_enquiry ON agentibe_quotations(buyer_id,enquiry_id,sequence DESC);
`;
export async function migrateSharedQuotations(store){return store.transaction(async client=>{await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-quotations-schema-v1'))");await client.query(QUOTATION_SCHEMA);});}
export class SharedQuotations {
  constructor({store,runtime,keyRing}){
    if(!keyRing?.keys||! /^[-a-zA-Z0-9_]{1,40}$/.test(keyRing.current||''))throw fail('Explicit quotation encryption keys are required.');
    this.store=store;this.runtime=runtime;this.kid=keyRing.current;this.keys=new Map();
    for(const [kid,key] of Object.entries(keyRing.keys)){if(!Buffer.isBuffer(key)||key.length!==32)throw fail('Quotation encryption keys must contain 32 bytes.');this.keys.set(kid,Buffer.from(key));}
    if(!this.keys.has(this.kid))throw fail('Current quotation encryption key is unavailable.');
    this.supplierNotices=new SharedNotifications(store);this.buyerNotices=new SharedNotifications(store,{role:'buyer'});
  }
  async migrate(){return migrateSharedQuotations(this.store);}
  owner(supplierId,actor){if(actor?.role!=='supplier'||actor.accountId!==supplierId||!actor.id)throw fail('Supplier quotation access denied.',403);identity(supplierId);}
  seal(quote,supplierId,buyerId,url){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',this.keys.get(this.kid),iv);
    cipher.setAAD(Buffer.from(JSON.stringify(['agentibe-quote-handoff/1',supplierId,buyerId,quote.id,quote.version,this.kid])));
    const bytes=Buffer.concat([cipher.update(url,'utf8'),cipher.final()]);return {kid:this.kid,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),cipher:bytes.toString('hex')};
  }
  open(quote,supplierId,buyerId){
    try{const sealed=quote.handoff,key=this.keys.get(sealed.kid);if(!key)throw Error();const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(sealed.iv,'hex'));decipher.setAAD(Buffer.from(JSON.stringify(['agentibe-quote-handoff/1',supplierId,buyerId,quote.id,quote.version,sealed.kid])));decipher.setAuthTag(Buffer.from(sealed.tag,'hex'));return Buffer.concat([decipher.update(Buffer.from(sealed.cipher,'hex')),decipher.final()]).toString('utf8');}
    catch{throw fail('Quotation checkout is unavailable. Check the configured encryption key ring.',503);}
  }
  async saveDraft(supplierId,input,actor,{client:transactionClient=null}={}){
    this.owner(supplierId,actor);uuid(input.enquiryId);
    if(!Number.isSafeInteger(input.amountMinor)||input.amountMinor<0||! /^[A-Z]{3}$/.test(input.currency||'')||typeof input.terms!=='string'||!input.terms.trim()||input.terms.length>3000||typeof input.validUntil!=='string'||!Number.isFinite(Date.parse(input.validUntil)))throw fail('Enter a subtotal, currency, scope and quotation expiry.');
    const transact=transactionClient?operation=>operation(transactionClient):this.store.transaction.bind(this.store);
    return transact(async client=>{
      const enquiry=(await client.query('SELECT * FROM agentibe_enquiries WHERE id=$1 AND supplier_id=$2',[input.enquiryId,supplierId])).rows[0];
      if(!enquiry?.data?.connectionId||!enquiry.data.offerSnapshot)throw fail('Quotation requires a linked buyer enquiry.',404);
      const now=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now;
      if(Date.parse(input.validUntil)<=now.getTime())throw fail('Choose a future quotation expiry.');
      const quote={id:randomUUID(),enquiryId:enquiry.id,amountMinor:input.amountMinor,currency:input.currency,terms:input.terms.trim(),validUntil:new Date(input.validUntil).toISOString(),status:'draft_not_sent',updatedAt:now.toISOString()};
      await client.query('INSERT INTO agentibe_quotations(id,supplier_id,buyer_id,enquiry_id,connection_id,website_id,status,valid_until,data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::json)',[quote.id,supplierId,enquiry.buyer_id,enquiry.id,enquiry.data.connectionId,enquiry.website_id,quote.status,quote.validUntil,JSON.stringify(quote)]);
      return publicQuote(quote);
    });
  }
  async send(supplierId,input,actor){
    this.owner(supplierId,actor);identity(input.quoteId);if(! /^[-a-zA-Z0-9_:.]+$/.test(input.quoteId))throw fail('Invalid quotation identity.');if(input.confirm!==true)throw fail('Confirm sending this quotation.');const destination=approvedUrl(input.checkoutUrl);
    return this.store.transaction(async client=>{
      const initial=(await client.query('SELECT * FROM agentibe_quotations WHERE id=$1 AND supplier_id=$2',[input.quoteId,supplierId])).rows[0];if(!initial)throw fail('Quotation not found.',404);
      const connection=await this.runtime.registry.row(initial.connection_id,{client});
      if(!connection)throw fail('Supplier connection is no longer available.',409);
      const context=await this.runtime.lockConnection(connection,client);
      if(!connection.config.trackingApproved)throw fail('Verified supplier-site attribution is required to send a payable quotation.',409);
      if(destination.origin!==new URL(connection.config.baseUrl).origin)throw fail('Use a quotation checkout page on this website’s approved origin.',403);
      const row=(await client.query('SELECT * FROM agentibe_quotations WHERE id=$1 AND supplier_id=$2 FOR UPDATE',[input.quoteId,supplierId])).rows[0],quote=row.data;
      if(quote.status==='sent'){if(quote.checkoutUrl!==destination.href)throw fail('Create a new draft to change a sent quotation.',409);return publicQuote(quote);}
      const now=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now;
      if(quote.status!=='draft_not_sent'||row.valid_until<=now||quote.amountMinor<1)throw fail('Only a current, positive quotation draft can be sent.',409);
      if(context.accepted.agreement.currency&&context.accepted.agreement.currency!==quote.currency)throw fail('Quotation currency must match the accepted supplier agreement.');
      Object.assign(quote,{checkoutUrl:destination.href,buyerAccountId:row.buyer_id,websiteId:row.website_id,connectionId:connection.id,generation:connection.generation,agreement:context.accepted.agreement,agreementFingerprint:context.accepted.fingerprint,status:'sent',sentAt:now.toISOString(),updatedAt:now.toISOString()});quote.version=version(quote);
      await client.query("UPDATE agentibe_quotations SET status='sent',data=$2::json WHERE id=$1",[quote.id,JSON.stringify(quote)]);
      await this.buyerNotices.schedule(row.buyer_id,'quote-sent-'+quote.id,{title:'Supplier quotation received',message:'Review the supplier scope, subtotal and terms before accepting.',websiteId:row.website_id},{client});
      await this.supplierNotices.schedule(supplierId,'quote-sent-'+quote.id,{title:'Quotation sent',message:'The buyer can review and accept this quotation.',websiteId:row.website_id},{client});
      return publicQuote(quote);
    });
  }
  async withdraw(supplierId,input,actor){
    this.owner(supplierId,actor);identity(input.quoteId);if(! /^[-a-zA-Z0-9_:.]+$/.test(input.quoteId))throw fail('Invalid quotation identity.');if(input.confirm!==true)throw fail('Confirm withdrawing the quotation.');
    return this.store.transaction(async client=>{
      const row=(await client.query('SELECT * FROM agentibe_quotations WHERE id=$1 AND supplier_id=$2 FOR UPDATE',[input.quoteId,supplierId])).rows[0];if(!row)throw fail('Quotation not found.',404);
      const quote=row.data;if(!['draft_not_sent','sent','withdrawn'].includes(quote.status))throw fail('An accepted quotation cannot be withdrawn.',409);
      if(quote.status==='withdrawn')return publicQuote(quote);
      quote.status='withdrawn';quote.updatedAt=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now.toISOString();
      await client.query("UPDATE agentibe_quotations SET status='withdrawn',data=$2::json WHERE id=$1",[quote.id,JSON.stringify(quote)]);
      if(row.status==='sent')await this.buyerNotices.schedule(row.buyer_id,'quote-withdrawn-'+quote.id,{title:'Supplier quotation withdrawn',message:'Ask the supplier for a replacement quotation before proceeding.',websiteId:row.website_id},{client});
      return publicQuote(quote);
    });
  }
  async accept(buyerId,input,{owner}={}){
    identity(buyerId);identity(input.quoteId);if(! /^[-a-zA-Z0-9_:.]+$/.test(input.quoteId))throw fail('Invalid quotation identity.');if(input.confirm!==true)throw fail('Confirm the quotation scope, subtotal and supplier checkout.');
    if(typeof owner!=='string'||! /^[a-f0-9]{64}$/.test(owner))throw fail('Buyer search session required.');
    return this.store.transaction(async client=>{
      const initial=(await client.query('SELECT * FROM agentibe_quotations WHERE id=$1 AND buyer_id=$2',[input.quoteId,buyerId])).rows[0];if(!initial)throw fail('Quotation not found.',404);
      const connection=await this.runtime.registry.row(initial.connection_id,{client});if(!connection)throw fail('Supplier connection is no longer available.',409);
      const context=await this.runtime.lockConnection(connection,client);
      if(!connection.config.trackingApproved)throw fail('Supplier attribution is unavailable.',409);
      const row=(await client.query('SELECT q.*,e.data AS enquiry FROM agentibe_quotations q JOIN agentibe_enquiries e ON e.id=q.enquiry_id AND e.buyer_id=q.buyer_id AND e.supplier_id=q.supplier_id WHERE q.id=$1 AND q.buyer_id=$2 FOR UPDATE OF q',[input.quoteId,buyerId])).rows[0];
      if(!row)throw fail('Quotation not found.',404);const quote=row.data,now=(await client.query('SELECT clock_timestamp() AS now')).rows[0].now;
      if(input.version!==quote.version||version(quote)!==quote.version)throw fail('Quotation changed. Review the current version.',409);
      if(!['sent','accepted'].includes(quote.status)||row.valid_until<=now)throw fail('Quotation expired or was withdrawn.',409);
      if(quote.generation!==connection.generation||quote.agreementFingerprint!==context.accepted.fingerprint)throw fail('Supplier terms or approval changed. Request a new quotation.',409);
      const destination=approvedUrl(quote.checkoutUrl);if(destination.origin!==new URL(connection.config.baseUrl).origin)throw fail('Quotation checkout origin changed.',409);
      if(quote.status==='accepted'){
        if(!quote.handoff||Date.parse(quote.handoffExpiresAt)<=now.getTime())throw fail('Quotation checkout link expired. Request a new quotation.',409);
        return {accepted:true,url:this.open(quote,row.supplier_id,buyerId),notice:'Supplier checkout only; payment has not been recorded.'};
      }
      const reference=randomBytes(32).toString('hex'),offer=structuredClone(row.enquiry.offerSnapshot);offer.price={...offer.price,currency:quote.currency};
      const record={accountId:row.supplier_id,connectionId:connection.id,websiteId:row.website_id,buyerAccountId:buyerId,offer,request:row.enquiry.requestSnapshot,agreement:quote.agreement,fingerprint:quote.agreementFingerprint,enquiryId:quote.enquiryId,introductionReference:row.enquiry.reference||null,quotationId:quote.id,quotationVersion:quote.version,expectedEligibleMinor:quote.amountMinor,issuedAt:now.getTime(),destination:destination.href};
      const referral=(await client.query('INSERT INTO agentibe_shared_referrals(token_hash,owner,supplier_id,connection_id,data) VALUES($1,$2,$3,$4,$5::json) RETURNING expires_at',[hash(reference),owner,row.supplier_id,connection.id,JSON.stringify(record)])).rows[0];destination.searchParams.set('agentibe_ref',reference);
      Object.assign(quote,{status:'accepted',acceptedAt:now.toISOString(),updatedAt:now.toISOString(),handoffExpiresAt:referral.expires_at.toISOString()});quote.handoff=this.seal(quote,row.supplier_id,buyerId,destination.href);
      await client.query("UPDATE agentibe_quotations SET status='accepted',data=$2::json WHERE id=$1",[quote.id,JSON.stringify(quote)]);
      await this.supplierNotices.schedule(row.supplier_id,'quote-accepted-'+quote.id,{title:'Buyer accepted your quotation',message:'The buyer continued to supplier checkout. Payment is not yet confirmed.',websiteId:row.website_id},{client});
      return {accepted:true,url:destination.href,notice:'Review final charges on the supplier website. Acceptance is not payment.'};
    });
  }
  async forBuyer(buyerId,enquiryIds){
    identity(buyerId);if(!Array.isArray(enquiryIds)||enquiryIds.length>50)throw fail('Invalid quotation page.');enquiryIds.forEach(uuid);if(!enquiryIds.length)return [];
    const rows=(await this.store.pool.query("SELECT q.data FROM agentibe_quotations q JOIN agentibe_enquiries e ON e.id=q.enquiry_id AND e.buyer_id=q.buyer_id AND e.supplier_id=q.supplier_id WHERE q.buyer_id=$1 AND q.enquiry_id=ANY($2::uuid[]) AND q.status<>'draft_not_sent' ORDER BY q.sequence DESC LIMIT 100",[buyerId,enquiryIds])).rows;return rows.map(row=>publicQuote(row.data));
  }
  async forSupplier(supplierId,enquiryIds,actor){
    this.owner(supplierId,actor);if(!Array.isArray(enquiryIds)||enquiryIds.length>50)throw fail('Invalid quotation page.');enquiryIds.forEach(uuid);if(!enquiryIds.length)return [];
    return (await this.store.pool.query('SELECT data FROM agentibe_quotations WHERE supplier_id=$1 AND enquiry_id=ANY($2::uuid[]) ORDER BY sequence DESC LIMIT 100',[supplierId,enquiryIds])).rows.reverse().map(row=>({...publicQuote(row.data),checkoutUrl:row.data.checkoutUrl||null}));
  }
}
