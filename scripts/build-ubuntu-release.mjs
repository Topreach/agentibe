import {readFile,readdir,lstat,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {resolve,join,relative} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {packageZip} from './build-role-packages.mjs';import {safeReleaseName,privateReleasePath,secretFindings,inspectZip} from './release-security.mjs';

export async function buildUbuntuRelease(root=fileURLToPath(new URL('../',import.meta.url))){
 const entries=[],findings=[],excluded=[];
 const add=async name=>{
  if(!safeReleaseName(name)||privateReleasePath(name)){excluded.push(name);return;}
  const file=join(root,name),info=await lstat(file);if(info.isSymbolicLink())throw Error('Release candidate contains a symlink: '+name);
  if(info.isDirectory()){for(const child of (await readdir(file)).sort())await add(name+'/'+child);return;}
  if(!info.isFile()||info.size>16*1024*1024)throw Error('Unsupported release file: '+name);
  const data=await readFile(file);findings.push(...secretFindings(data,name));if(name.endsWith('.zip'))inspectZip(data,{label:name});entries.push({name,data});
 };
 for(const name of ['package.json','package-lock.json','.gitignore','README.md','backend/src','backend/README.md','scripts','public','contracts','deploy','supplier-connectors','supplier-adapters','docs'])await add(name);
 // The working template is deliberately not read or copied: it may hold the user's test key.
 const cleanTemplate=execFileSync('git',['show','HEAD:.env.example'],{cwd:root,stdio:'pipe'});
 findings.push(...secretFindings(cleanTemplate,'.env.example (committed template)'));entries.push({name:'.env.example',data:cleanTemplate});
 entries.push({name:'TRANSFER-NOTES.txt',data:Buffer.from('Review candidate only. No deployment or production approval was performed.\nVerify the adjacent ZIP SHA-256 before extraction into a NEW release directory.\nInstall server dependencies with npm ci --omit=dev --ignore-scripts.\nPreserve protected /etc/agentibe/shared.env and the existing key ring; no real credentials are supplied in this archive.\nFor the tested AI account, configure OPENAI_MODEL=gpt-5.4-mini explicitly in protected server configuration.\nUse the PostgreSQL agentibe-shared-web, agentibe-shared-worker and agentibe-shared-backup units; the legacy SQLite units are historical references.\nReview the effective systemd WorkingDirectory and ExecStart against the new release path. Do not overwrite the running release or private server files.\nRun nginx -t, health/readiness, real supplier acceptance, restore/backup, email and concurrency checks before approving production.\nThe local working .env.example may contain a test key; it was not copied. Clean it before any Git commit.\n')});
 if(findings.length){const error=Error('Release blocked by credential-like source content.');error.findings=findings;throw error;}
 const manifest={createdAt:new Date().toISOString(),approval:'review_candidate_not_production_approval',baseRevision:execFileSync('git',['rev-parse','HEAD'],{cwd:root,stdio:'pipe'}).toString().trim(),credentials:'No working environment files, key rings, databases or local work data included. Template comes from committed source.',files:entries.map(({name,data})=>({path:name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})),excluded};
 entries.push({name:'TRANSFER-MANIFEST.json',data:Buffer.from(JSON.stringify(manifest,null,2)+'\n')});
 const zip=packageZip(entries);inspectZip(zip,{label:'Ubuntu release candidate'});
 const directory=resolve(root,'work/transfer');if(relative(root,directory).startsWith('..'))throw Error('Invalid transfer destination.');await mkdir(directory,{recursive:true});
 const file=join(directory,'agentibe-ubuntu-candidate.zip'),checksum=createHash('sha256').update(zip).digest('hex');await writeFile(file,zip,{mode:0o600});await writeFile(file+'.sha256',checksum+'  agentibe-ubuntu-candidate.zip\n',{mode:0o600});await writeFile(join(directory,'transfer-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{mode:0o600});
 return {file,files:entries.length,bytes:zip.length,sha256:checksum,workingTemplateIncluded:false,productionApproved:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{console.log(JSON.stringify(await buildUbuntuRelease(),null,2));}catch(error){console.error(JSON.stringify({error:error.message,findings:error.findings||[]}));process.exitCode=1;}}
