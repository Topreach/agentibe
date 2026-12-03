import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {probeSupplier,validateProbePlan,reviewPilotReport,connectorCapabilities} from '../backend/src/pilot-probe.mjs';
const [command,...args]=process.argv.slice(2),options={};
function parse(){for(let i=0;i<args.length;i++){const key=args[i];if(!/^--[a-z-]+$/.test(key)||options[key]!==undefined)throw Error('Use unique --option value arguments.');if(key==='--confirm-read-only')options[key]=true;else{const value=args[++i];if(!value||value.startsWith('--'))throw Error('Missing value for '+key);options[key]=value;}}}
const location=(env,name)=>process.env[env]||new URL('../work/'+name,import.meta.url);
const registry=()=>location('AGENTIBE_COMMERCE_DB','commerce.sqlite');
const loadJson=path=>{if(!path)throw Error('JSON file required.');const raw=readFileSync(resolve(path));if(raw.length>1000000)throw Error('Pilot JSON exceeds 1 MB.');return JSON.parse(raw.toString('utf8'));};
const write=value=>{if(!options['--output'])throw Error('Provide --output for a new report file.');writeFileSync(resolve(options['--output']),JSON.stringify(value,null,2)+'\n',{flag:'wx'});console.log('Created '+resolve(options['--output']));};
let runtime,auth,drafts,dashboard;
try{parse();if(command==='template'){write({version:1,connectionId:'ENTER_REGISTERED_CONNECTION_ID',samples:1,scenarios:[{name:'Known supplier item or service',request:{category:'goods',transaction:'buy',scope:'foreign',buyerCountry:'',supplierCountry:'',searchPhrase:'',quantity:1,mode:'Single product'}}]});}
 else if(command==='list'||command==='review'){
  if(command==='list'&&!existsSync(registry()))console.log(JSON.stringify({connections:[],limit:100,notice:'No supplier registry exists yet. Configure and authorise a supplier before running a live probe.'},null,2));else{
  if(!existsSync(registry()))throw Error('No existing supplier registry. Configure and authorise a supplier first.');const db=new DatabaseSync(registry() instanceof URL?fileURLToPath(registry()):registry(),{readOnly:true});
  try{if(command==='list'){const rows=db.prepare('SELECT id,enabled,config FROM commerce_connections ORDER BY id LIMIT 100').all();console.log(JSON.stringify({connections:rows.map(row=>{const c=JSON.parse(row.config);return {id:row.id,enabled:row.enabled===1,mode:c.mode||'commerce',capabilities:connectorCapabilities(c.type)};}),limit:100,notice:'Read-only inventory. Enabled is not a substitute for current approval.'},null,2));}
   else{const report=loadJson(options['--report']),row=db.prepare('SELECT config,fingerprint FROM commerce_connections WHERE id=? AND enabled=1').get(report.connectionId);if(!row)throw Error('Enabled connection required.');const fingerprint=createHash('sha256').update(row.fingerprint+'\n'+row.config).digest('hex');console.log(JSON.stringify(reviewPilotReport(report,{fingerprint}),null,2));}
  }finally{db.close();}
  }
 }
 else if(command==='probe'){
  if(options['--confirm-read-only']!==true||!options['--operator-id'])throw Error('Supply --operator-id and --confirm-read-only for an authorised registry probe.');
  if(!options['--output']||existsSync(resolve(options['--output'])))throw Error('Provide a new --output path; existing reports are never overwritten.');
  const plan=validateProbePlan(loadJson(options['--plan']));
  const files={accounts:location('AGENTIBE_ACCOUNTS_FILE','supplier-accounts.json'),auth:location('AGENTIBE_AUTH_DB','supplier-auth.sqlite'),drafts:location('AGENTIBE_DRAFT_DB','supplier-onboarding.sqlite'),dashboard:location('AGENTIBE_DASHBOARD_DB','supplier-dashboard.sqlite'),key:location('AGENTIBE_VAULT_KEY_FILE','supplier-vault.key'),registry:registry()};
  if(Object.values(files).some(file=>!existsSync(file)))throw Error('Existing supplier setup and approval records are required. No new account or secret will be created.');
  const [{SupplierAccounts},{SupplierAuth},{OnboardingStore},{SupplierDashboard},{CommerceRuntime}]=await Promise.all([import('../backend/src/accounts.mjs'),import('../backend/src/supplier-auth.mjs'),import('../backend/src/onboarding-store.mjs'),import('../backend/src/supplier-dashboard.mjs'),import('../backend/src/commerce.mjs')]);
  const accounts=await new SupplierAccounts({file:files.accounts}).load();auth=new SupplierAuth({file:files.auth});drafts=new OnboardingStore({file:files.drafts});dashboard=new SupplierDashboard({file:files.dashboard,keyFile:files.key});runtime=new CommerceRuntime({file:files.registry,accounts,dashboard,siteReader:(id,website)=>{const user=auth.db.prepare('SELECT draft_token FROM supplier_users WHERE id=?').get(id);return user?drafts.read(user.draft_token)?.websites.find(site=>site.id===website):null;}});
  const row=runtime.db.prepare('SELECT * FROM commerce_connections WHERE id=? AND enabled=1').get(plan.connectionId);if(!row||!runtime.current(row))throw Error('Connection is unavailable or approval/configuration has changed.');const driver=runtime.driver(row);if(!driver)throw Error('Connection credential is unavailable.');
  const fingerprint=createHash('sha256').update(row.fingerprint+'\n'+row.config).digest('hex');const report=await probeSupplier(driver,plan,{configurationFingerprint:fingerprint});report.capabilities=connectorCapabilities(JSON.parse(row.config).type);report.operatorId=options['--operator-id'];write(report);
 }
 else throw Error('Use template, list, probe or review. See docs/pilot-check.md.');
}catch{console.error('Pilot check could not complete. Check command arguments, report evidence, existing approval and output path. No secrets or supplier response bodies were printed.');process.exitCode=1;}finally{runtime?.close();dashboard?.close();drafts?.close();auth?.close();}
