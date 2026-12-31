import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs';
import {promisify} from 'node:util';
import {createWriteStream} from 'node:fs';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
const args=process.argv.slice(2);
if(args.some(a=>!['--browsers','--security-only'].includes(a)))throw Error('Use --browsers or --security-only.');
const root=resolve('.'),out=resolve('work/quality-review');await promisify(mkdir)(out,{recursive:true});
const env={...process.env};
const portablePhp=resolve('work/tools/php/php.exe');
if(process.platform==='win32'&&!env.AGENTIBE_PHP_BINARY&&existsSync(portablePhp))env.AGENTIBE_PHP_BINARY=portablePhp;
const npm=process.env.npm_execpath;
if(!npm)throw Error('Run this through npm run test:quality.');
const npmRun=(...args)=>[npm,...args];
const steps=[
 ...(!args.includes('--security-only')?[
 ['application',npmRun('run','test:all')],['contracts',npmRun('run','test:contracts')],
 ['mobile-unit',npmRun('--prefix','mobile','test')],['connector-inventory',npmRun('run','contracts:inventory')],
 ['local-http-load',['scripts/http-load-check.mjs','1000','16']]]:[]),
 ['source-secrets',npmRun('run','security:source')],
 ['server-audit',npmRun('audit','--json')],['mobile-audit',npmRun('--prefix','mobile','audit','--json')],
 ['browser-library-audit',['node_modules/retire/lib/cli.js','--path','public','--cachedir',out+'/retire-cache','--outputformat','json','--outputpath',out+'/retire-public.json']],
 ['server-sbom',['node_modules/@cyclonedx/cyclonedx-npm/bin/cyclonedx-npm-cli.js','--package-lock-only','--output-reproducible','--output-file',out+'/server-sbom.json']],
 ['mobile-sbom',['node_modules/@cyclonedx/cyclonedx-npm/bin/cyclonedx-npm-cli.js','--package-lock-only','--output-reproducible','--output-file',out+'/mobile-sbom.json','mobile/package.json']],
 ...(args.includes('--browsers')?[
 ['mobile-build',npmRun('--prefix','mobile','run','build')],
 ['browsers',['mobile/scripts/browser-regression.mjs','--browsers','chromium,firefox,webkit','--suite','all']]]:[])
];
const results=[];let active;
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{active?.kill(signal);process.exitCode=1;});
for(const [name,command] of steps){
 const started=Date.now(),log=createWriteStream(out+'/'+name+'.log');
 const result=await new Promise(resolveResult=>{
  active=spawn(process.execPath,command,{cwd:root,env,windowsHide:true,stdio:['ignore','pipe','pipe']});
  active.stdout.pipe(log,{end:false});active.stderr.pipe(log,{end:false});
  const timeout=setTimeout(()=>active?.kill('SIGTERM'),name==='browsers'?30*60*1000:10*60*1000);
  active.once('error',()=>{clearTimeout(timeout);resolveResult({exitCode:null,status:'execution_error'});});
  active.once('close',(code,signal)=>{clearTimeout(timeout);resolveResult({exitCode:code,status:code===0?'passed':signal?'interrupted':'failed'});});
 });active=null;await new Promise(resolveLog=>log.end(resolveLog));
 if(['application','contracts','mobile-unit'].includes(name)&&result.status==='passed'){
  const output=await readFile(out+'/'+name+'.log','utf8');
  const skipped=[...output.matchAll(/(?:ℹ|#) skipped (\d+)/g)].reduce((sum,match)=>sum+Number(match[1]),0);
  result.skipped=skipped;if(skipped)result.status='incomplete';
 }
 results.push({name,...result,durationMs:Date.now()-started,log:name+'.log'});
 console.log(`${name}: ${result.status}`);
}
const summary={createdAt:new Date().toISOString(),scope:'Local synthetic integration and browser evidence; no live suppliers, SMTP receipt, provider payments, AI-model calls or physical devices.',results,requiresSeparateAcceptance:['Owned real supplier goods and services connections','Email verification/reset/2FA receipt','Google OAuth redirect on deployed hostname','Payment sandbox reconciliation','Android/iPhone signed app and push','Ubuntu backup restore, alerts and production capacity']};
await promisify(writeFile)(out+'/summary.json',JSON.stringify(summary,null,2)+'\n');
if(results.some(r=>r.status!=='passed'))process.exitCode=1;
