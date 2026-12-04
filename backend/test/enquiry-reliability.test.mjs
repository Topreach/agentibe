import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Worker} from 'node:worker_threads';
import {SupplierDashboard} from '../src/supplier-dashboard.mjs';
import {supplierEnquiryReply} from '../src/supplier-enquiries.mjs';
const actor={role:'supplier',accountId:'seller',id:'user'};
test('enquiry replies stay account scoped, preserve earlier messages and enforce the cap',()=>{
 const d=new SupplierDashboard({file:':memory:'});try{
 d.put('seller','enquiry',{id:'e',buyerAccountId:'buyer',messages:[{role:'buyer',message:'Original'}]});
 assert.throws(()=>supplierEnquiryReply(d,'other',{enquiryId:'e',confirm:true,message:'No'},actor),/denied/);
 for(let i=0;i<99;i++)supplierEnquiryReply(d,'seller',{enquiryId:'e',confirm:true,message:'Reply '+i},actor);
 assert.throws(()=>supplierEnquiryReply(d,'seller',{enquiryId:'e',confirm:true,message:'Over cap'},actor),/limit/);
 const item=d.rows('seller','enquiry')[0];assert.equal(item.messages.length,100);assert.equal(item.messages[0].message,'Original');assert.equal(item.status,'awaiting_buyer');
 }finally{d.close();}
});
test('independent database writers retain every successful concurrent reply',async()=>{
 const folder=mkdtempSync(join(tmpdir(),'agentibe-enquiry-')),file=join(folder,'dashboard.sqlite');
 const d=new SupplierDashboard({file});
 try{
 d.put('seller','enquiry',{id:'e',buyerAccountId:'buyer',messages:[]});d.close();
 const moduleUrl=new URL('../src/supplier-dashboard.mjs',import.meta.url).href,replyUrl=new URL('../src/supplier-enquiries.mjs',import.meta.url).href;
 const source=`const {workerData,parentPort}=require('node:worker_threads');(async()=>{const {SupplierDashboard}=await import(workerData.moduleUrl);const {supplierEnquiryReply}=await import(workerData.replyUrl);const d=new SupplierDashboard({file:workerData.file});try{parentPort.postMessage('ready');parentPort.once('message',()=>{try{for(let i=0;i<40;i++)supplierEnquiryReply(d,'seller',{enquiryId:'e',confirm:true,message:workerData.prefix+i},{role:'supplier',accountId:'seller',id:'user'});parentPort.postMessage('done');}catch(e){throw e;}finally{d.close();}});}catch(e){d.close();throw e;}})();`;
 const workers=['a','b'].map(prefix=>new Worker(source,{eval:true,workerData:{file,moduleUrl,replyUrl,prefix}}));
 const done=workers.map(w=>new Promise((resolve,reject)=>{w.on('error',reject);w.on('exit',code=>code===0?resolve():reject(Error('Worker exit '+code)));}));
 await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{w.once('message',resolve);w.once('error',reject);})));workers.forEach(w=>w.postMessage('go'));await Promise.all(done);
 const check=new SupplierDashboard({file});try{const messages=check.rows('seller','enquiry')[0].messages;assert.equal(messages.length,80);assert.equal(new Set(messages.map(m=>m.message)).size,80);}finally{check.close();}
 }finally{try{d.close();}catch{}rmSync(folder,{recursive:true,force:true});}
});
