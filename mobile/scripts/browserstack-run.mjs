import {readFile} from 'node:fs/promises';
import {parseEnv} from 'node:util';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {parse} from 'yaml';
import {browserstackOrigin,credentialState,validateCloudConfig} from './browserstack-policy.mjs';
const require=createRequire(import.meta.url),cwd=fileURLToPath(new URL('../',import.meta.url));
const args=process.argv.slice(2);if(args.length>1||args.some(a=>!['--check','--list','--local'].includes(a)))throw Error('Use --check, --list or --local.');
const env={...process.env,DEBUG:''};
try{const saved=parseEnv(await readFile(new URL('../.env.browserstack.local',import.meta.url),'utf8'));for(const key of ['BROWSERSTACK_USERNAME','BROWSERSTACK_ACCESS_KEY','AGENTIBE_BROWSERSTACK_ORIGIN'])if(!env[key]&&saved[key])env[key]=saved[key];}catch(error){if(error.code!=='ENOENT')throw Error('Private BrowserStack environment could not be loaded.');}
const origin=browserstackOrigin(env.AGENTIBE_BROWSERSTACK_ORIGIN||'https://agentibe.com');
validateCloudConfig(parse(await readFile(new URL('../browserstack.yml',import.meta.url),'utf8')));
const state=credentialState(env);
if(args.includes('--check')){console.log(JSON.stringify({configurationValid:true,origin,...state,mode:'direct Playwright cloud connection',suite:'Anonymous public smoke only; authenticated supplier journeys require configured test fixtures.'},null,2));if(!state.cloudReady)process.exitCode=2;}
else if(!args.includes('--list')&&!args.includes('--local')&&!state.cloudReady){console.error('Cloud run blocked: configure BROWSERSTACK_USERNAME and BROWSERSTACK_ACCESS_KEY privately. No cloud session was started.');process.exitCode=2;}
else{
 env.AGENTIBE_BROWSERSTACK_ORIGIN=origin;
 env.AGENTIBE_BROWSERSTACK_LOCAL_VALIDATION=args.includes('--local')?'1':'0';
 env.AGENTIBE_BROWSERSTACK_BUILD_NAME='Agentibe public smoke '+new Date().toISOString().replace(/[:.]/g,'-');
 const command=[require.resolve('@playwright/test/cli'),'test','--config','playwright.browserstack.config.mjs',...(args.includes('--list')?['--list']:[])];
 const child=spawn(process.execPath,command,{cwd,env,windowsHide:true,stdio:'inherit'});
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>child.kill(signal));
 child.once('error',()=>{console.error('Playwright could not start.');process.exitCode=2;});child.once('exit',code=>{process.exitCode=code??1;});
}
