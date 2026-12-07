const fail=(message,status=400)=>Object.assign(Error(message),{status});
export const favouriteSchema=users=>`CREATE TABLE IF NOT EXISTS buyer_favourites(buyer_id TEXT NOT NULL REFERENCES ${users}(id) ON DELETE CASCADE,supplier_id TEXT NOT NULL,name TEXT NOT NULL,website TEXT NOT NULL,nickname TEXT NOT NULL DEFAULT '',PRIMARY KEY(buyer_id,supplier_id));`;
const identity=value=>{if(typeof value!=='string'||!/^[-a-zA-Z0-9_:.]{1,160}$/.test(value))throw fail('Invalid supplier identity.');return value;};
export class BuyerFavourites {
 constructor(auth){this.auth=auth;}
 async query(sql,args=[]){if(this.auth.store)return this.auth.store.pool.query(sql,args);const result=this.auth.db.prepare(sql.replace(/\$\d+/g,'?'));return {rows:/^SELECT/i.test(sql)?result.all(...args):[],...(!/^SELECT/i.test(sql)?{changes:result.run(...args).changes}:{})};}
 async list(buyer){identity(buyer);return (await this.query('SELECT supplier_id AS "supplierId",name,website,nickname FROM buyer_favourites WHERE buyer_id=$1 ORDER BY supplier_id LIMIT 200',[buyer])).rows;}
 async require(buyer,supplier){identity(supplier);identity(buyer);const found=(await this.query('SELECT supplier_id AS "supplierId",name,website,nickname FROM buyer_favourites WHERE buyer_id=$1 AND supplier_id=$2',[buyer,supplier])).rows[0];if(!found)throw fail('Choose a supplier from your own favourites.',404);return found;}
 async save(buyer,{supplierId,name,website,nickname=''}){
  identity(buyer);identity(supplierId);if(typeof nickname!=='string'||nickname.length>80||/[\u0000-\u001f]/.test(nickname))throw fail('Use a nickname of up to 80 characters.');
  if(typeof name!=='string'||!name.trim()||name.length>300)throw fail('Supplier name unavailable.');
  const url=new URL(website);if(url.protocol!=='https:'||url.username||url.password)throw fail('Supplier website unavailable.');
  const args=[buyer,supplierId,name.trim(),url.origin,nickname.trim()];
  const write=async query=>{const {rows}=await query('SELECT supplier_id FROM buyer_favourites WHERE buyer_id=$1',[buyer]);if(rows.length>=200&&!rows.some(r=>r.supplier_id===supplierId))throw fail('You can save up to 200 favourite suppliers.',409);await query("INSERT INTO buyer_favourites(buyer_id,supplier_id,name,website,nickname) VALUES($1,$2,$3,$4,$5) ON CONFLICT(buyer_id,supplier_id) DO UPDATE SET name=excluded.name,website=excluded.website,nickname=excluded.nickname",args);};
  if(this.auth.store)await this.auth.store.transaction(async client=>{const owner=await client.query("SELECT id FROM agentibe_users WHERE id=$1 AND role='buyer' FOR UPDATE",[buyer]);if(!owner.rowCount)throw fail('Buyer account required.',401);await write((sql,args)=>client.query(sql,args));});
  else {this.auth.db.exec('BEGIN IMMEDIATE');try{const rows=this.auth.db.prepare('SELECT supplier_id FROM buyer_favourites WHERE buyer_id=?').all(buyer);if(rows.length>=200&&!rows.some(r=>r.supplier_id===supplierId))throw fail('You can save up to 200 favourite suppliers.',409);this.auth.db.prepare("INSERT INTO buyer_favourites(buyer_id,supplier_id,name,website,nickname) VALUES(?,?,?,?,?) ON CONFLICT(buyer_id,supplier_id) DO UPDATE SET name=excluded.name,website=excluded.website,nickname=excluded.nickname").run(...args);this.auth.db.exec('COMMIT');}catch(e){this.auth.db.exec('ROLLBACK');throw e;}}
  return this.require(buyer,supplierId);
 }
 async remove(buyer,supplier){identity(buyer);identity(supplier);await this.query('DELETE FROM buyer_favourites WHERE buyer_id=$1 AND supplier_id=$2',[buyer,supplier]);return {removed:true};}
}
// Resolve identity from owner-bound evidence, never from client-supplied business details.
export async function favouriteEvidence(input,{buyer,owner,accounts,runtime}){
 if(input.offerToken){const saved=await runtime.offer(input.offerToken,owner);const row=runtime.registry?await runtime.registry.row(saved.rowId):runtime.db.prepare('SELECT * FROM commerce_connections WHERE id=?').get(saved.rowId);if(!row)throw fail('Supplier connection unavailable.',409);const supplierId=row.supplier_id||row.account_id,account=await accounts.account(supplierId);return {supplierId,name:account.profile.businessName,website:account.profile.website};}
 if(typeof input.orderKey==='string'&&input.orderKey.length<=4000){const order=typeof accounts.orderForBuyer==='function'?await accounts.orderForBuyer(input.orderKey,buyer):accounts.data.orders[input.orderKey];if(!order||order.buyerAccountId!==buyer)throw fail('Purchase not found.',404);const account=await accounts.account(order.supplierAccountId);return {supplierId:order.supplierAccountId,name:account.profile.businessName,website:account.profile.website};}
 throw fail('Save a supplier from one of your purchases or current offers.');
}
