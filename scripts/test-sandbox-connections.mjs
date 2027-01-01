import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const directory=join(root,'work/sandbox-connections');await mkdir(directory,{recursive:true});
const env={...process.env},php=join(root,'work/tools/php/php.exe');
if(process.platform==='win32'&&!env.AGENTIBE_PHP_BINARY&&existsSync(php))env.AGENTIBE_PHP_BINARY=php;
const regressions=['wordpress-plugin','wordpress-connection-http','node-connector','feed-adapters','supplier-webhook','service-sandbox','supplier-knowledge','supplier-matching','service-demand','bigcommerce-media','bigcommerce-variants'];
const checks=[
 {name:'adapter-and-negative-cases',args:['--test','backend/test/sandbox-connection-matrix.test.mjs']},
 {name:'connector-and-evidence-regressions',args:['--test',...regressions.map(name=>'backend/test/'+name+'.test.mjs')]},
 {name:'buyer-dashboard-desktop-phone',args:[join(root,'mobile/node_modules/@playwright/test/cli.js'),'test','--config','playwright.connections.config.mjs'],cwd:join(root,'mobile')}
];
const results=[];
for(const check of checks){
 console.log('\nRunning '+check.name);
 const result=await new Promise(resolveRun=>{
  const child=spawn(process.execPath,check.args,{cwd:check.cwd||root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});let output='';
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{const text=chunk.toString();output+=text;process.stdout.write(text);});
  child.once('error',()=>resolveRun({exitCode:1,output:output+'\nUnable to start test process.'}));
  child.once('close',code=>resolveRun({exitCode:code??1,output}));
 });
 await writeFile(join(directory,check.name+'.log'),result.output);
 const skipped=Number(/(?:ℹ|#) skipped (\d+)/.exec(result.output)?.[1]||0);
 results.push({name:check.name,status:result.exitCode?'failed':skipped?'incomplete':'passed',exitCode:result.exitCode,skipped});
}
const summary={checkedAt:new Date().toISOString(),environment:'local_protocol_simulations_and_connector_harnesses',status:results.every(r=>r.status==='passed')?'passed':'action_required',results,
 limitations:['Hosted vendor stores and WordPress installation not exercised','Live AI intentionally unavailable; real manual fallback used','No real email, checkout, payment or supplier enquiry/reply exchange','Native structured fields are limited to each adapter mapping; no quality verification inferred']};
await writeFile(join(directory,'summary.json'),JSON.stringify(summary,null,2)+'\n');console.log('\n'+JSON.stringify(summary,null,2));
if(summary.status!=='passed')process.exitCode=1;
