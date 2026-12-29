import {spawn} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),cwd=fileURLToPath(new URL('../',import.meta.url));
const {values}=parseArgs({options:{browsers:{type:'string',default:'chromium,firefox,webkit'},suite:{type:'string',default:'all'}}});
const browsers=values.browsers.split(',');
if(new Set(browsers).size!==browsers.length||browsers.some(name=>!['chromium','firefox','webkit'].includes(name))||!['web','mobile','pwa','extensions','all'].includes(values.suite))throw Error('Use --browsers chromium,firefox,webkit and --suite web, mobile, pwa, extensions or all.');
if(values.suite==='extensions'&&!browsers.includes('chromium'))throw Error('Installed extension acceptance requires Chromium.');
const suitesFor=browser=>values.suite==='all'?['web','mobile','pwa',...(browser==='chromium'?['extensions']:[])]:values.suite==='extensions'&&browser!=='chromium'?[]:[values.suite],results=[];
await mkdir(new URL('../test-results/',import.meta.url),{recursive:true});
let child,interrupted=false;
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{interrupted=true;child?.kill('SIGINT');});
for(const browser of browsers)for(const suite of suitesFor(browser)){
 if(interrupted)break;
 console.log('Running '+suite+' acceptance in '+browser+'...');
 const start=Date.now(),log=createWriteStream(new URL('../test-results/regression-'+suite+'-'+browser+'.log',import.meta.url));
 const exitCode=await new Promise((resolve,reject)=>{
  child=spawn(process.execPath,[require.resolve('@playwright/test/cli'),'test','--config',({web:'playwright.web.config.mjs',mobile:'playwright.config.mjs',pwa:'playwright.pwa.config.mjs',extensions:'playwright.extensions.config.mjs'})[suite]],{cwd,env:{...process.env,AGENTIBE_TEST_BROWSER:browser,AGENTIBE_BROWSER_CHANNEL:''},stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',chunk=>log.write(chunk));child.stderr.on('data',chunk=>log.write(chunk));child.once('error',reject);child.once('exit',code=>resolve(code??1));
 });child=null;
 await new Promise(resolve=>log.end(resolve));
 let stats=null;try{stats=JSON.parse(await readFile(new URL('../test-results/'+suite+'-'+browser+'.json',import.meta.url),'utf8')).stats;}catch{}
 const result={suite,browser,exitCode,durationMs:Date.now()-start,stats};results.push(result);console.log(JSON.stringify(result));
}
const report={createdAt:new Date().toISOString(),playwright:require('@playwright/test/package.json').version,interrupted,scope:'Local application and packaged-app browser tests with synthetic provider/account fixtures. Not live SMTP, payments, suppliers, devices or store acceptance.',results};
await writeFile(new URL('../test-results/regression-summary.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
if(interrupted||results.some(result=>result.exitCode!==0))process.exitCode=1;
