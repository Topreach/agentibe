import test from 'node:test';import assert from 'node:assert/strict';
import {SupplierDashboard} from '../src/supplier-dashboard.mjs';
import {enquiryPage} from '../src/enquiry-page.mjs';
import {supplierEnquiryReply,buyerEnquiryAction} from '../src/supplier-enquiries.mjs';
const actor={role:'supplier',accountId:'s',id:'u'};
test('cursor pages stay bounded and isolated across accounts and websites when new enquiries arrive',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{
 for(let i=0;i<80;i++)d.put(i%2?'s':'other','enquiry',{id:'e'+i,websiteId:i%3?'a':'b',buyerAccountId:'buyer',messages:[]});
 const first=enquiryPage(d.db,'s',{limit:7,websiteId:'a'});assert.equal(first.items.length,7);assert.ok(first.page.hasMore);assert.ok(first.items.every(e=>Number(e.id.slice(1))%2===1&&e.websiteId==='a'));
 d.put('s','enquiry',{id:'new',websiteId:'a',messages:[]});const seen=new Set(first.items.map(e=>e.id));let page=first;
 while(page.page.hasMore){page=enquiryPage(d.db,'s',{limit:7,websiteId:'a',cursor:page.page.nextCursor});for(const e of page.items){assert.ok(!seen.has(e.id));assert.notEqual(e.id,'new');seen.add(e.id);}}
 assert.equal(seen.size,27);assert.throws(()=>enquiryPage(d.db,'s',{limit:500}),/page size/);assert.throws(()=>enquiryPage(d.db,'s',{cursor:'1 OR 1=1'}),/cursor/);
 }finally{d.close();}
});
test('retrying a reply retains one message and conflicting reuse is rejected',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{
 d.put('s','enquiry',{id:'e',buyerAccountId:'b',messages:[]});const input={enquiryId:'e',confirm:true,message:'Hello',requestId:'reply-request-0001'};
 supplierEnquiryReply(d,'s',input,actor);supplierEnquiryReply(d,'s',input,actor);assert.equal(d.rows('s','enquiry')[0].messages.length,1);
 assert.throws(()=>supplierEnquiryReply(d,'s',{...input,message:'Changed'},actor),e=>e.status===409);assert.equal(d.rows('s','enquiry')[0].messages.length,1);
 buyerEnquiryAction(d,'b',{action:'reply',id:'e',confirm:true,message:'Thanks',requestId:'buyer-request-0001'});buyerEnquiryAction(d,'b',{action:'reply',id:'e',confirm:true,message:'Thanks',requestId:'buyer-request-0001'});assert.equal(d.rows('s','enquiry')[0].messages.length,2);
 assert.throws(()=>buyerEnquiryAction(d,'other',{action:'reply',id:'e',confirm:true,message:'No',requestId:'buyer-request-0001'}),/not found/);assert.equal(d.db.prepare('SELECT count(*) AS n FROM enquiry_commands').get().n,2);
 }finally{d.close();}
});


test('enquiry creation replays after offer expiry and rolls back failed attempts',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{
 d.db.exec('CREATE TABLE commerce_connections(id TEXT,account_id TEXT,website_id TEXT,enabled INTEGER,config TEXT)');d.db.prepare('INSERT INTO commerce_connections VALUES(?,?,?,?,?)').run('c','s','site',1,'{}');let lookups=0;
 const runtime={db:d.db,current:()=>true,offer:()=>{lookups++;return {rowId:'c',offer:{id:'product',title:'Chair',supplier:{name:'Seller'}},request:{quantity:2}};}};
 const input={action:'create',offerToken:'token',message:'Two chairs',confirm:true,requestId:'create-request-001'};
 const first=buyerEnquiryAction(d,'b',input,{runtime,owner:'buyer-session'});runtime.offer=()=>{throw Error('Expired offer');};
 assert.equal(buyerEnquiryAction(d,'b',input,{runtime,owner:'buyer-session'}).id,first.id);assert.equal(lookups,1);assert.equal(d.rows('s','enquiry').length,1);
 assert.throws(()=>buyerEnquiryAction(d,'b',{...input,requestId:'create-request-002'},{runtime}),/Expired/);assert.equal(d.db.prepare('SELECT count(*) AS n FROM enquiry_commands').get().n,1);
 }finally{d.close();}
});

test('notification events commit with replies, survive an enqueue failure and retry after restart',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs');const {tmpdir}=await import('node:os');const {join}=await import('node:path');const folder=mkdtempSync(join(tmpdir(),'agentibe-outbox-')),file=join(folder,'dashboard.sqlite');let d=new SupplierDashboard({file});
 try{
 d.put('s','enquiry',{id:'e',buyerAccountId:'b',messages:[]});d.db.exec('DELETE FROM dashboard_event_outbox');let calls=0;d.onRecord=()=>{assert.equal(d.db.isTransaction,false);calls++;throw Error('Queue unavailable');};
 const input={enquiryId:'e',confirm:true,message:'Saved despite alert failure',requestId:'outbox-request-001'};supplierEnquiryReply(d,'s',input,actor);assert.equal(calls,1);assert.equal(d.rows('s','enquiry')[0].messages.length,1);assert.equal(d.db.prepare('SELECT count(*) AS n FROM dashboard_event_outbox').get().n,1);
 d.close();d=new SupplierDashboard({file});const delivered=[];d.onRecord=(accountId,kind,value)=>{assert.equal(d.db.isTransaction,false);delivered.push({accountId,kind,id:value.id});};d.db.exec('UPDATE dashboard_event_outbox SET next_attempt=0');d.flushRecordEvents();assert.deepEqual(delivered,[{accountId:'s',kind:'enquiry',id:'e'}]);assert.equal(d.db.prepare('SELECT count(*) AS n FROM dashboard_event_outbox').get().n,0);
 supplierEnquiryReply(d,'s',input,actor);assert.equal(delivered.length,1);assert.equal(d.rows('s','enquiry')[0].messages.length,1);
 }finally{d.close();rmSync(folder,{recursive:true,force:true});}
});

test('rolled-back record changes do not leave a notification event',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{d.db.exec('BEGIN IMMEDIATE');d.put('s','notification',{id:'n',title:'Not committed'});assert.equal(d.db.prepare('SELECT count(*) AS n FROM dashboard_event_outbox').get().n,1);d.db.exec('ROLLBACK');assert.equal(d.rows('s','notification').length,0);assert.equal(d.db.prepare('SELECT count(*) AS n FROM dashboard_event_outbox').get().n,0);}finally{d.close();}
});

test('buyer conversation pages and quotations remain isolated and older quotes stay accessible',async()=>{
 const {buyerEnquiriesPage}=await import('../src/supplier-enquiries.mjs');const {buyerQuotations}=await import('../src/supplier-quotations.mjs');const d=new SupplierDashboard({file:':memory:'});try{
 for(let i=0;i<60;i++){const id='buyer-e'+i;d.put('s','enquiry',{id,buyerAccountId:i%2?'b':'other',messages:[]});d.put('s','quotation',{id:'q'+i,enquiryId:id,buyerAccountId:i%2?'b':'other',status:'sent',amountMinor:100,currency:'USD'});}
 const first=buyerEnquiriesPage(d,'b');assert.equal(first.enquiries.length,25);assert.ok(first.page.hasMore);const second=buyerEnquiriesPage(d,'b',first.page.nextCursor);assert.equal(second.enquiries.length,5);assert.equal(second.page.hasMore,false);const ids=second.enquiries.map(e=>e.id);const quotes=buyerQuotations(d,'b',ids);assert.equal(quotes.length,5);assert.ok(quotes.every(q=>ids.includes(q.enquiryId)));assert.equal(buyerQuotations(d,'other',ids).length,0);assert.throws(()=>buyerEnquiriesPage(d,'b','-1'),/cursor/);
 }finally{d.close();}
});

test('supplier dashboard bounds HTTP enquiry views and returns quotations for that page only',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{for(let i=0;i<40;i++){d.put('s','enquiry',{id:'e'+i,websiteId:'site',buyerAccountId:'b',messages:[]});d.put('s','quotation',{id:'q'+i,enquiryId:'e'+i,status:'draft_not_sent'});}const view=d.view('s',actor,{account:{}},{websites:[]},{enquiries:{limit:10}});assert.equal(view.enquiries.length,10);assert.equal(view.quotations.length,10);assert.ok(view.enquiryPage.hasMore);assert.ok(view.quotations.every(q=>view.enquiries.some(e=>e.id===q.enquiryId)));}finally{d.close();}
});
