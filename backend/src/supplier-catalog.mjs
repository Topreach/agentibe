import {DatabaseSync} from 'node:sqlite';import {mkdirSync} from 'node:fs';import {dirname} from 'node:path';import {fileURLToPath} from 'node:url';
// Supplier push-feed catalog: offers and supplier knowledge that a connected
// website publishes through the signed webhook instead of answering live
// searches. Rows expire so a stale feed cannot silently masquerade as live data.
export class SupplierCatalog{
 constructor({file,db}={}){if(db)this.db=db;else{const name=file instanceof URL?fileURLToPath(file):file||':memory:';if(name!==':memory:')mkdirSync(dirname(name),{recursive:true});this.db=new DatabaseSync(name);}this.db.exec(`PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS supplier_catalog(connection_id TEXT NOT NULL,offer_id TEXT NOT NULL,data TEXT NOT NULL,search_text TEXT NOT NULL,pushed_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(connection_id,offer_id));
  CREATE TABLE IF NOT EXISTS supplier_knowledge(connection_id TEXT PRIMARY KEY,data TEXT NOT NULL,pushed_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS supplier_webhook_events(connection_id TEXT NOT NULL,event_id TEXT NOT NULL,payload_hash TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(connection_id,event_id));`);}
 close(){this.db.close();}
 async transact(fn){this.db.exec('BEGIN IMMEDIATE');try{const result=await fn(this);this.db.exec('COMMIT');return result;}catch(e){this.db.exec('ROLLBACK');throw e;}}
 async claimEvent(connectionId,eventId,digest,at){this.db.prepare('DELETE FROM supplier_webhook_events WHERE created_at<?').run(at-172800000);const row=this.db.prepare('SELECT payload_hash FROM supplier_webhook_events WHERE connection_id=? AND event_id=?').get(connectionId,eventId);if(row)return row.payload_hash===digest?'duplicate':'conflict';this.db.prepare('INSERT INTO supplier_webhook_events VALUES(?,?,?,?)').run(connectionId,eventId,digest,at);return 'new';}
 async upsert(connectionId,entries,{at,expiresAt}){const stmt=this.db.prepare('INSERT INTO supplier_catalog VALUES(?,?,?,?,?,?) ON CONFLICT(connection_id,offer_id) DO UPDATE SET data=excluded.data,search_text=excluded.search_text,pushed_at=excluded.pushed_at,expires_at=excluded.expires_at');for(const e of entries)stmt.run(connectionId,e.offerId,JSON.stringify(e.data),e.searchText,at,expiresAt);}
 async replace(connectionId,entries,meta){this.db.prepare('DELETE FROM supplier_catalog WHERE connection_id=?').run(connectionId);await this.upsert(connectionId,entries,meta);}
 async remove(connectionId,ids){const stmt=this.db.prepare('DELETE FROM supplier_catalog WHERE connection_id=? AND offer_id=?');for(const id of ids)stmt.run(connectionId,id);}
 async removePrefix(connectionId,prefix){this.db.prepare("DELETE FROM supplier_catalog WHERE connection_id=? AND offer_id LIKE ? ESCAPE '\\'").run(connectionId,prefix.replace(/[\\%_]/g,c=>'\\'+c)+'%');}
 async offers(connectionId,at){return this.db.prepare('SELECT offer_id,data,search_text,pushed_at FROM supplier_catalog WHERE connection_id=? AND expires_at>? ORDER BY pushed_at DESC').all(connectionId,at).map(r=>({offerId:r.offer_id,data:JSON.parse(r.data),searchText:r.search_text,pushedAt:r.pushed_at}));}
 async knowledge(connectionId,at){const r=this.db.prepare('SELECT data FROM supplier_knowledge WHERE connection_id=? AND expires_at>?').get(connectionId,at);return r?JSON.parse(r.data):null;}
 async setKnowledge(connectionId,data,{at,expiresAt}){this.db.prepare('INSERT INTO supplier_knowledge VALUES(?,?,?,?) ON CONFLICT(connection_id) DO UPDATE SET data=excluded.data,pushed_at=excluded.pushed_at,expires_at=excluded.expires_at').run(connectionId,JSON.stringify(data),at,expiresAt);}
 async count(connectionId,at){return this.db.prepare('SELECT COUNT(*) n FROM supplier_catalog WHERE connection_id=? AND expires_at>?').get(connectionId,at).n;}
}
let shared;
export function defaultCatalog(){return shared||(shared=new SupplierCatalog({file:process.env.AGENTIBE_CATALOG_DB||new URL('../../work/supplier-catalog.sqlite',import.meta.url)}));}
