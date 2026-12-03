import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRequirement } from './ai.mjs';
import { comparison, retrieve } from './engine.mjs';
import { loadDrivers } from './connections/drivers.mjs';
import { prepareSupplierSetup, connectorPackageFiles } from './connections/setup.mjs';
import { SupplierAccounts } from './accounts.mjs';

try {
  if (process.argv.includes('--supplier-setup') || process.argv.includes('--generate-connector')) {
    const generate=process.argv.includes('--generate-connector');
    const flag=generate?'--generate-connector':'--supplier-setup';
    const profilePath=process.argv[process.argv.indexOf(flag)+1];
    if(!profilePath||profilePath.startsWith('--'))throw new Error('Supply a credential-free supplier profile JSON file.');
    const plan=prepareSupplierSetup(JSON.parse(await readFile(profilePath,'utf8')));
    if(!generate)console.log(JSON.stringify(plan,null,2));
    else {
      const files=await connectorPackageFiles(plan);
      const directory=resolve(dirname(fileURLToPath(import.meta.url)),'../generated',plan.id);
      // Refuse overwrites: an existing mapping may contain the supplier's own work.
      await mkdir(dirname(directory),{recursive:true});await mkdir(directory);
      for(const [name,contents]of Object.entries(files)){const path=resolve(directory,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,contents,{flag:'wx'});}
      console.log(JSON.stringify({status:'template_generated_not_deployed',directory,files:Object.keys(files),containsCredentials:false},null,2));
    }
  } else if (process.argv.includes('--supplier-search') || process.argv.includes('--supplier-check')) {
    const check = process.argv.includes('--supplier-check');
    const flag = check ? '--supplier-check' : '--supplier-search';
    const index = process.argv.indexOf(flag);
    const registryPath = process.argv[index+1];
    if (!registryPath || registryPath.startsWith('--')) throw new Error('Provide an operator-owned connection registry file.');
    const configs = JSON.parse(await readFile(registryPath,'utf8'));
    const accountsIndex=process.argv.indexOf('--accounts');
    const accountsPath=accountsIndex>=0?process.argv[accountsIndex+1]:null;
    if(accountsIndex>=0&&(!accountsPath||accountsPath.startsWith('--')))throw new Error('Provide the operator-owned supplier account store path.');
    const accounts=accountsPath?await new SupplierAccounts({file:accountsPath}).load():null;
    const drivers = loadDrivers(configs,accounts?{accountAccess:(id,connectionId)=>accounts.connectionAccess(id,connectionId)}:{});
    if(check) {
      console.log(JSON.stringify({mode:'connection_checks',results:await Promise.all(drivers.map(driver=>driver.health()))},null,2));
    } else {
      const requestPath=process.argv[index+2];
      if(!requestPath||requestPath.startsWith('--'))throw new Error('Provide a reviewed search request JSON file.');
      const request=JSON.parse(await readFile(requestPath,'utf8'));
      console.log(JSON.stringify(await retrieve(request,drivers),null,2));
    }
  } else if (process.argv.includes('--demo')) {
    const listings = JSON.parse(await readFile(new URL('../test/fixtures.json', import.meta.url), 'utf8'));
    const results = ['goods', 'vehicle', 'property', 'land'].map(category => ({ category, comparisons: comparison(listings, { category, transaction: category === 'property' ? 'rent' : 'buy', scope: 'local', buyerCountry: 'NG', searchArea: 'Lagos' }) }));
    console.log(JSON.stringify({ mode: 'fixtures_not_live', results }, null, 2));
  } else if (process.argv.includes('--brief')) {
    const text = process.argv.slice(process.argv.indexOf('--brief') + 1).join(' ');
    console.log(JSON.stringify({ mode: 'live_ai_requirement_extraction_only', requirement: await extractRequirement({ text }) }, null, 2));
  } else if (process.argv.includes('--coverage')) {
    console.log(JSON.stringify(await retrieve({ category: 'land', transaction: 'buy', scope: 'foreign', buyerCountry: 'NG', supplierCountry: 'GH' }, []), null, 2));
  } else {
    console.log('Usage: node src/cli.mjs --demo | --coverage | --brief "requirement" | --supplier-check registry.json | --supplier-search registry.json request.json | --supplier-setup profile.json | --generate-connector profile.json');
  }
} catch (error) {
  console.error(JSON.stringify({ status: 'error', message: error.message }));
  process.exitCode = 1;
}
