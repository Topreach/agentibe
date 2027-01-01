import {createHash} from 'node:crypto';
import {rfqFingerprint} from './bulk-rfq.mjs';
export function enquiryCommand(dashboard,scope,input,execute,project=value=>value){
 const key=input.requestId??null;
 if(key!==null&&(typeof key!=='string'||!/^[-a-zA-Z0-9_]{16,100}$/.test(key)))throw Object.assign(Error('Invalid message request identifier.'),{status:400});
 const fingerprint=createHash('sha256').update(JSON.stringify([input.action||'enquiry_reply',input.id||input.enquiryId||null,input.offerToken||null,String(input.message||'').trim(),input.confirm===true,...rfqFingerprint(input)])).digest('hex');
 dashboard.db.exec('BEGIN IMMEDIATE');
 try{
  const receipt=key&&dashboard.db.prepare('SELECT fingerprint,enquiry_id FROM enquiry_commands WHERE scope=? AND request_id=?').get(scope,key);
  if(receipt){if(receipt.fingerprint!==fingerprint)throw Object.assign(Error('This request identifier was already used for a different message.'),{status:409});const row=dashboard.db.prepare("SELECT data FROM dashboard_records WHERE id=? AND kind='enquiry'").get(receipt.enquiry_id);if(!row)throw Object.assign(Error('Conversation is no longer available.'),{status:404});dashboard.db.exec('COMMIT');dashboard.flushRecordEvents();return project(JSON.parse(row.data));}
  const result=execute();
  if(key)dashboard.db.prepare('INSERT INTO enquiry_commands(scope,request_id,fingerprint,enquiry_id,at) VALUES(?,?,?,?,?)').run(scope,key,fingerprint,result.id,dashboard.clock());
  dashboard.db.exec('COMMIT');dashboard.flushRecordEvents();return result;
 }catch(error){if(dashboard.db.isTransaction)dashboard.db.exec('ROLLBACK');throw error;}
}
