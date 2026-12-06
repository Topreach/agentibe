import {readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SharedPostgres} from '../src/shared/postgres.mjs';
const url=new URL(process.env.AGENTIBE_TEST_PG_URL||'invalid:');
if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||Number(url.port)<10000||Number(url.port)>60000)throw Error('Use an isolated loopback test PostgreSQL on a non-production high port.');
const store=new SharedPostgres({connectionString:url.href}),root=fileURLToPath(new URL('../../',import.meta.url));let child,stopping=false;
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{stopping=true;child?.kill('SIGTERM');});
let total=0,passed=0,failed=0,skipped=0,cleaned=0;
try{
 const requested=process.argv.slice(2);
 if(new Set(requested).size!==requested.length||requested.some(name=>!/^shared-[-a-z0-9]+\.test\.mjs$/.test(name)))throw Error('Choose unique shared integration test filenames.');
 const available=(await readdir(new URL('./',import.meta.url))).filter(name=>/^shared-.*\.test\.mjs$/.test(name)).sort();
 const files=requested.length?available.filter(name=>requested.includes(name)):available;if(requested.some(name=>!files.includes(name)))throw Error('Unknown shared integration test file.');
 for(const file of files){
  if(stopping)throw Error('Shared tests interrupted.');
  const name='agentibe_test_run_'+randomUUID().replaceAll('-','');if(!/^agentibe_test_run_[a-f0-9]{32}$/.test(name))throw Error('Invalid test schema.');
  await store.pool.query('CREATE SCHEMA '+name);
  try{
   const target=new URL(url);target.searchParams.set('options','-c search_path='+name);
   let output='';const code=await new Promise((resolve,reject)=>{
    child=spawn(process.execPath,['--test','--test-reporter=spec','backend/integration/'+file],{cwd:root,env:{...process.env,AGENTIBE_TEST_PG_URL:target.href},stdio:['ignore','pipe','pipe']});
    child.stdout.on('data',chunk=>{const text=chunk.toString();output+=text;process.stdout.write(text);});child.stderr.on('data',chunk=>process.stderr.write(chunk));child.once('error',reject);child.once('exit',code=>resolve(code));
   });child=null;
   const count=label=>Number(output.match(new RegExp('(?:ℹ|#) '+label+' (\\d+)'))?.[1]||0);
   const tests=count('tests'),pass=count('pass'),fail=count('fail'),skip=count('skipped');total+=tests;passed+=pass;failed+=fail;skipped+=skip;
   if(code!==0&&!fail)failed++;
  }finally{
   const owner=(await store.pool.query('SELECT nspowner=(SELECT usesysid FROM pg_user WHERE usename=current_user) AS own FROM pg_namespace WHERE nspname=$1',[name])).rows[0];
   if(owner?.own!==true)throw Error('Test schema ownership changed; cleanup stopped.');
   await store.pool.query('DROP SCHEMA '+name+' CASCADE');cleaned++;
  }
 }
 console.log(JSON.stringify({sharedTests:total,passed,failed,skipped,isolatedSchemasCleaned:cleaned}));if(failed||skipped||passed!==total)process.exitCode=1;
}finally{await store.close();}
