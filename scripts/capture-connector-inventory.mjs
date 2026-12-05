import {readFile,writeFile} from 'node:fs/promises';
import {sourceDigest} from '../backend/src/source-digest.mjs';
const root=new URL('../',import.meta.url),file=new URL('contracts/universal-v2/inventory.json',root);
const inventory=JSON.parse(await readFile(file,'utf8'));
// Exact source allowlist prevents accidental environment/database/vault inspection.
const approved=new Set(['backend/src/connections/drivers.mjs','backend/src/connections/extended-drivers.mjs','backend/src/connections/setup.mjs','backend/src/connections/transport.mjs','backend/src/node-connection-service.mjs','backend/src/cli-connection-http.mjs','backend/src/node-pairing.mjs','backend/src/wordpress-connection-service.mjs','supplier-connectors/node/node-init/cli.mjs','supplier-connectors/node/node-init/lifecycle.mjs','supplier-connectors/node/node-connector/index.mjs','supplier-connectors/wordpress/agentibe-wordpress-connector/agentibe-wordpress-connector.php','supplier-connectors/wordpress/agentibe-wordpress-connector/lifecycle.php','supplier-connectors/php/src/Kernel.php','supplier-connectors/php/src/PdoSource.php','supplier-connectors/php/src/Laravel/ConnectorController.php','public/downloads/agentibe-adapter-contract.json']);
approved.add('backend/src/connections/universal-policy.mjs');approved.add('supplier-connectors/php/src/PlainPhp.php');
approved.add('backend/src/supplier-dashboard.mjs');approved.add('backend/src/connection-revision.mjs');approved.add('backend/src/operator-workflow.mjs');
approved.add('backend/src/bigcommerce-media.mjs');
approved.add('backend/src/bigcommerce-offers.mjs');
approved.add('backend/src/supplier-routing.mjs');
approved.add('backend/src/enquiry-command.mjs');
approved.add('backend/src/enquiry-page.mjs');
approved.add('backend/src/supplier-enquiries.mjs');
approved.add('backend/src/supplier-quotations.mjs');
approved.add('backend/src/dashboard-pages.mjs');
approved.add('backend/src/shared/postgres.mjs');
approved.add('backend/src/shared/worker.mjs');
approved.add('backend/src/shared/notifications.mjs');
approved.add('backend/src/shared/import.mjs');
approved.add('scripts/data-backup.mjs');
approved.add('scripts/shared-operations.mjs');
approved.add('scripts/validate-live-supplier.mjs');
approved.add('scripts/shared-failover-check.mjs');
approved.add('backend/integration/lab/postgres-lab.sh');
approved.add('backend/src/production-readiness.mjs');
approved.add('backend/src/shared/auth.mjs');
approved.add('backend/src/shared/auth-import.mjs');
approved.add('backend/src/shared/enquiries.mjs');
approved.add('backend/src/role-access.mjs');
approved.add('backend/src/admin-http.mjs');
approved.add('scripts/dev-server.mjs');
approved.add('backend/src/shared/mobile-access.mjs');
approved.add('backend/src/mobile-http.mjs');
approved.add('backend/src/storage-errors.mjs');
approved.add('backend/src/shared/accounts.mjs');
approved.add('backend/src/accounts.mjs');
approved.add('backend/src/commission-rates.mjs');
approved.add('backend/src/supplier-billing.mjs');
approved.add('backend/src/website-agreements.mjs');
approved.add('backend/src/shared/onboarding.mjs');
approved.add('backend/src/shared/credentials.mjs');
approved.add('backend/src/onboarding-store.mjs');
approved.add('backend/src/shared/registry.mjs');
approved.add('backend/src/shared/commerce.mjs');
approved.add('backend/src/shared/quotations.mjs');
approved.add('public/app.js');
approved.add('public/buyer-chat.js');
const args=process.argv.slice(2);if(args.some(arg=>arg!=='--check'))throw Error('Use --check or no arguments');
if(args.includes('--check')&&inventory.sourceEncoding!=='utf8-lf')throw Error('Refresh the source inventory with canonical UTF-8/LF hashing');inventory.sourceEncoding='utf8-lf';
const mismatches=[];
for(const entry of inventory.sources){
 if(!approved.has(entry.path))throw Error('Inventory contains a non-approved source path');
 const sha256=sourceDigest(await readFile(new URL(entry.path,root)));
 if(sha256!==entry.sha256)mismatches.push(entry.path);entry.sha256=sha256;
}
if(args.includes('--check')){if(mismatches.length)throw Error('Source baseline changed; review and refresh inventory: '+mismatches.join(', '));console.log('Connector source inventory matches '+inventory.sources.length+' approved files.');}
else{await writeFile(file,JSON.stringify(inventory,null,2)+'\n');console.log('Refreshed approved source hashes; capability claims and drift decisions were not changed.');}
