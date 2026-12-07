import {verifyBackup} from '../../../scripts/data-backup.mjs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {websiteIdentity} from '../website-identity.mjs';
import {validateDraft} from '../onboarding-store.mjs';
import {SupplierAccounts} from '../accounts.mjs';
import {requireSharedSchema} from './schema.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message)=>Object.assign(Error(message),{status:409});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const permitted={
 'supplier-auth.sqlite':new Set(['supplier_users','supplier_sessions','supplier_registration','supplier_recovery_limits']),
 'supplier-onboarding.sqlite':new Set(['drafts','website_drafts']),
 'commerce.sqlite':new Set(['routing_schema','commerce_monitor_cursor','merchant_order_cursor']),
 'admin-operations.sqlite':new Set(['supplier_activity_email_cursor']),
 'public-interests.sqlite':new Set(['interest_settings','interest_limits']),
};
const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
const bounded=value=>{const text=JSON.stringify(value);if(Buffer.byteLength(text)>262144)throw fail('Supplier migration snapshot exceeds its limit.');return text;};
export async function inspectSupplierBackup(directory){
 const manifest=await verifyBackup(directory),migrationId=hash(JSON.stringify(manifest)),files=new Set(manifest.files.map(f=>f.path));
 for(const needed of ['supplier-auth.sqlite','supplier-onboarding.sqlite','supplier-accounts.json'])if(!files.has(needed))throw fail('Required supplier source is missing.');
 // This deliberately narrow importer must never silently skip populated operational tables.
 for(const entry of manifest.files.filter(f=>f.database)){
  const db=new DatabaseSync(join(directory,entry.path),{readOnly:true});try{for(const {name}of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()){
   const allowed=permitted[entry.path]?.has(name),count=db.prepare('SELECT count(*) AS n FROM "'+name.replaceAll('"','""')+'"').get().n;
   if(count&&!allowed)throw fail('Populated source requires a different migration: '+entry.path+'/'+name+'. No supplier data was written.');
  }}finally{db.close();}
 }
 const state=JSON.parse(await readFile(join(directory,'supplier-accounts.json'),'utf8'));
 if(state.version!==1||!object(state.accounts)||!Array.isArray(state.audit))throw fail('Invalid supplier account snapshot.');
 for(const [name,value]of Object.entries(state))if(!['version','accounts','audit'].includes(name)&&value&&typeof value==='object'&&Object.keys(value).length)throw fail('Non-empty account data requires a different migration: '+name+'.');
 const source=new DatabaseSync(join(directory,'supplier-auth.sqlite'),{readOnly:true}),drafts=new DatabaseSync(join(directory,'supplier-onboarding.sqlite'),{readOnly:true});
 try{const users=source.prepare('SELECT id,draft_token,email,salt,password_hash FROM supplier_users ORDER BY id').all(),rows=drafts.prepare('SELECT * FROM drafts ORDER BY id').all(),plans=[],claims=new Set();
  if(users.length<1||users.length>1000||Object.keys(state.accounts).length!==users.length||rows.length!==users.length)throw fail('This migration requires matched registered suppliers, accounts and owned drafts only.');
  const domain=new SupplierAccounts();domain.data.accounts=state.accounts;
  for(const user of users){const account=state.accounts[user.id],row=rows.find(d=>d.id===hash(user.draft_token));if(!account||account.id!==user.id||!row||!Number.isSafeInteger(row.revision)||row.revision<1)throw fail('Supplier/account/draft ownership mismatch.');
   if(!/^[a-f0-9]{64}$/.test(user.draft_token)||typeof user.id!=='string'||user.id.length>160)throw fail('Invalid supplier identity.');
   const draft=JSON.parse(row.data);if(!object(draft)||!Array.isArray(draft.websites))throw fail('Invalid supplier draft.');
   const clean=validateDraft({business:draft.business,websites:draft.websites.map(site=>Object.fromEntries(Object.entries(site).filter(([k])=>['id','url','productSystem','progress','configurationDraft'].includes(k))))});
   for(let n=0;n<clean.websites.length;n++){const website=clean.websites[n],saved=draft.websites[n];if(!website.websiteKey||website.websiteKey!==saved.websiteKey||claims.has(website.websiteKey))throw fail('Duplicate or inconsistent website reservation.');claims.add(website.websiteKey);}
   const sites=domain.sites(account);if(!sites.length||sites.length>3||!account.profile?.businessName||!/^[A-Z]{2}$/.test(account.profile.country))throw fail('Supplier profile is incomplete.');
   for(const site of sites)if(!draft.websites.some(d=>d.websiteKey===websiteIdentity(site.url).key))throw fail('Account website is not owned by the supplier draft.');
   if(!draft.websites.some(d=>d.websiteKey===websiteIdentity(account.profile.website).key))throw fail('Profile website does not belong to its draft.');
   plans.push({user,account,draft,sites,row});bounded(account);bounded(draft);
  }
  for(const audit of state.audit)if(!/^[a-f0-9-]{36}$/i.test(audit.id||'')||!state.accounts[audit.accountId])throw fail('Unmapped account audit record requires review.');
  const reservations=drafts.prepare('SELECT website_key,draft_id FROM website_drafts').all();for(const entry of reservations)if(!plans.some(p=>p.row.id===entry.draft_id&&p.draft.websites.some(s=>s.websiteKey===entry.website_key)))throw fail('Unmapped legacy website reservation requires review.');
  return {migrationId,plans,audit:state.audit,counts:{suppliers:plans.length,drafts:plans.length,accountWebsites:plans.reduce((n,p)=>n+p.sites.length,0),websiteReservations:claims.size,accountAudit:state.audit.length},nonOperationalMarkersRetainedInBackup:true};
 }finally{source.close();drafts.close();}
}
export async function importSharedSuppliers(store,directory,{apply=false}={}){
 if(typeof apply!=='boolean')throw fail('Use an explicit apply flag.');await requireSharedSchema(store);const snapshot=await inspectSupplierBackup(directory);
 const receipt={migrationId:snapshot.migrationId,counts:snapshot.counts,mode:apply?'applied':'checked',sessionsImported:0,connectionsActivated:0,credentialsImported:0,runtimeCutover:false,requiresFreshBackupBeforeCutover:true};
 await store.transaction(async client=>{
  await client.query("SELECT pg_advisory_xact_lock(hashtext('agentibe-supplier-initial-import'))");
  for(const p of snapshot.plans){
   const user=(await client.query("SELECT * FROM agentibe_users WHERE id=$1 AND role='supplier' FOR SHARE",[p.user.id])).rows[0];
   if(!user||user.draft_token!==p.user.draft_token||user.email!==p.user.email||user.salt!==p.user.salt||user.password_hash!==p.user.password_hash)throw fail('Import and verify matching supplier authentication first.');
   if(!user.registration?.companyWebsite||!p.draft.websites.some(s=>s.websiteKey===websiteIdentity(user.registration.companyWebsite).key))throw fail('Registration website and supplier draft differ.');
   const prior=(await client.query('SELECT * FROM agentibe_supplier_accounts WHERE id=$1 FOR UPDATE',[user.id])).rows[0];
   if(prior&&!same(prior.data,p.account))throw fail('Existing supplier account differs; no existing record was overwritten.');
   const oldDraft=(await client.query('SELECT * FROM agentibe_onboarding_drafts WHERE id=$1 FOR UPDATE',[p.row.id])).rows[0];
   if(oldDraft&&(oldDraft.owner_id!==user.id||Number(oldDraft.revision)!==p.row.revision||!same(oldDraft.data,p.draft)))throw fail('Existing supplier draft differs; no existing record was overwritten.');
   const keys=p.draft.websites.map(s=>s.websiteKey).sort();for(const key of keys)await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['website-claim:'+key]);
   for(const site of p.sites){const key=websiteIdentity(site.url).key,row=(await client.query('SELECT * FROM agentibe_supplier_websites WHERE website_key=$1',[key])).rows[0];if(row&&(row.supplier_id!==user.id||row.website_id!==site.id||row.url!==site.url))throw fail('Website already belongs to a different account or configuration.');}
   for(const site of p.draft.websites){const row=(await client.query('SELECT * FROM agentibe_onboarding_websites WHERE website_key=$1',[site.websiteKey])).rows[0];if(row&&(row.draft_id!==p.row.id||row.expires_at!==null))throw fail('Website reservation conflicts with the registered supplier.');}
   if(!apply)continue;
   if(!prior)await client.query('INSERT INTO agentibe_supplier_accounts(id,data) VALUES($1,$2::json)',[user.id,bounded(p.account)]);
   if(!oldDraft)await client.query('INSERT INTO agentibe_onboarding_drafts(id,revision,data,owner_id,updated_at) VALUES($1,$2,$3::json,$4,$5)',[p.row.id,p.row.revision,bounded(p.draft),user.id,new Date(p.row.updated_at).toISOString()]);
   for(const site of p.sites)await client.query('INSERT INTO agentibe_supplier_websites(website_key,supplier_id,website_id,url) VALUES($1,$2,$3,$4) ON CONFLICT(website_key) DO NOTHING',[websiteIdentity(site.url).key,user.id,site.id,site.url]);
   for(const site of p.draft.websites)await client.query('INSERT INTO agentibe_onboarding_websites(website_key,draft_id,expires_at) VALUES($1,$2,NULL) ON CONFLICT(website_key) DO NOTHING',[site.websiteKey,p.row.id]);
  }
  for(const entry of snapshot.audit){const old=(await client.query('SELECT data FROM agentibe_account_audit WHERE id=$1',[entry.id])).rows[0];if(old&&JSON.stringify(Object.entries(old.data).sort())!==JSON.stringify(Object.entries(entry).sort()))throw fail('Account audit conflicts with existing data.');if(apply&&!old)await client.query('INSERT INTO agentibe_account_audit(id,supplier_id,data) VALUES($1,$2,$3::jsonb)',[entry.id,entry.accountId,JSON.stringify(entry)]);}
  if(apply)await client.query("INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES('supplier_initial_migration','system',$1,$2::jsonb) ON CONFLICT(domain,tenant_id,id) DO NOTHING",[snapshot.migrationId,JSON.stringify(receipt)]);
 });
 return receipt;
}
