import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agentibe-referral-review-'));
for(const [key,file]of Object.entries({AGENTIBE_ADMIN_DB:'admin.sqlite',AGENTIBE_AUTH_DB:'suppliers.sqlite',AGENTIBE_DRAFT_DB:'drafts.sqlite',AGENTIBE_BUYER_DB:'buyers.sqlite',AGENTIBE_OPERATIONS_DB:'operations.sqlite',AGENTIBE_ACCOUNTS_FILE:'accounts.json',AGENTIBE_DASHBOARD_DB:'dashboard.sqlite',AGENTIBE_VAULT_KEY_FILE:'vault.key',AGENTIBE_COMMERCE_DB:'commerce.sqlite'}))process.env[key]=join(dir,file);
process.env.AGENTIBE_ACCOUNT_MAIL_ENABLED='0';
const {createPreviewServer}=await import('./dev-server.mjs');
const server=createPreviewServer();server.listen(4196,'127.0.0.1',()=>console.log('Isolated referral acceptance: 4196'));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.close(()=>process.exit(0));server.closeAllConnections();setTimeout(()=>process.exit(0),2000).unref();});
