import {DatabaseSync} from 'node:sqlite';
import {createHash,randomBytes} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
/** Browser approval never carries a session/token into a deep link. The native
 * requester must retain its separate secret and exchange it once, within 5 min. */
export class MobileAccess {
 constructor({file=':memory:',buyers,suppliers,clock=()=>Date.now()}={}){
  Object.assign(this,{buyers,suppliers,clock});const name=file instanceof URL?fileURLToPath(file):file;
  if(name!==':memory:')mkdirSync(dirname(name),{recursive:true,mode:0o700});this.db=new DatabaseSync(name);
  this.db.exec(`PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS mobile_authorizations(id TEXT PRIMARY KEY,secret_hash TEXT NOT NULL,code_hash TEXT UNIQUE NOT NULL,role TEXT NOT NULL,expires INTEGER NOT NULL,user_id TEXT,session_hash TEXT);
   CREATE TABLE IF NOT EXISTS mobile_access_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,until INTEGER NOT NULL);`);
 }
 close(){this.db.close();}
 store(role){if(!['buyer','supplier'].includes(role))throw fail('Choose Buyer Bot or Seller Bot.');return role==='buyer'?this.buyers:this.suppliers;}
 limit(address){const now=this.clock(),key=hash(String(address));this.db.prepare('DELETE FROM mobile_access_limits WHERE until<=?').run(now);this.db.prepare('INSERT INTO mobile_access_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1').run(key,now+60000);if(this.db.prepare('SELECT count FROM mobile_access_limits WHERE key=?').get(key).count>10)throw fail('Too many device sign-in requests. Wait a minute.',429);}
 start(role,address){this.store(role);this.limit(address);this.db.prepare('DELETE FROM mobile_authorizations WHERE expires<=?').run(this.clock());if(this.db.prepare('SELECT COUNT(*) AS n FROM mobile_authorizations').get().n>=1000)throw fail('Device sign-in is busy. Retry shortly.',503);
  const id=randomBytes(16).toString('hex'),secret=randomBytes(32).toString('hex'),code=randomBytes(16).toString('hex'),expires=this.clock()+300000;
  this.db.prepare('INSERT INTO mobile_authorizations VALUES(?,?,?,?,?,NULL,NULL)').run(id,hash(secret),hash(code),role,expires);return {id,secret,code,role,expiresAt:new Date(expires).toISOString()};
 }
 pending(code){if(!/^[a-f0-9]{32}$/.test(code||''))throw fail('Device request expired. Start again in the app.',404);const row=this.db.prepare('SELECT * FROM mobile_authorizations WHERE code_hash=? AND expires>?').get(hash(code),this.clock());if(!row)throw fail('Device request expired. Start again in the app.',404);return row;}
 inspect(code){const row=this.pending(code);return {role:row.role,approved:!!row.user_id,expiresAt:new Date(row.expires).toISOString()};}
 approve(code,role,session){const row=this.pending(code);if(row.role!==role)throw fail('Account role does not match this app.',403);const user=this.store(role).session(session);if(!user)throw fail('Sign in to approve this device.',401);const result=this.db.prepare('UPDATE mobile_authorizations SET user_id=?,session_hash=? WHERE id=? AND user_id IS NULL').run(user.id,hash(session),row.id);if(!result.changes)throw fail('This device request was already approved.',409);return {approved:true};}
 cancel({id,secret,role}){this.store(role);if(typeof id!=='string'||typeof secret!=='string'||secret.length>64)throw fail('Invalid device request.');this.db.prepare('DELETE FROM mobile_authorizations WHERE id=? AND secret_hash=? AND role=?').run(id,hash(secret),role);return {cancelled:true};}
 exchange({id,secret,role}){this.store(role);if(!/^[a-f0-9]{32}$/.test(id||'')||!/^[a-f0-9]{64}$/.test(secret||''))throw fail('Invalid device exchange.',401);
  this.db.exec('BEGIN IMMEDIATE');try{const row=this.db.prepare('SELECT * FROM mobile_authorizations WHERE id=? AND secret_hash=? AND role=? AND expires>?').get(id,hash(secret),role,this.clock());if(!row)throw fail('Device sign-in expired or already used.',401);if(!row.user_id){this.db.exec('COMMIT');return {pending:true};}
   const store=this.store(role),prefix=role==='buyer'?'buyer':'supplier';const user=store.db.prepare(`SELECT u.* FROM ${prefix}_users u JOIN ${prefix}_sessions s ON s.user_id=u.id WHERE u.id=? AND s.token_hash=? AND s.expires_at>?`).get(row.user_id,row.session_hash,this.clock());
   if(!user)throw fail('The approving session ended. Start again in the app.',401);
   const deleted=this.db.prepare('DELETE FROM mobile_authorizations WHERE id=?').run(row.id);if(!deleted.changes)throw fail('Device sign-in already used.',409);
   const account=store.issue(user);this.db.exec('COMMIT');return account;
  }catch(error){this.db.exec('ROLLBACK');throw error;}
 }
}
