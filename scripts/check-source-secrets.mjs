import {readFile,lstat} from 'node:fs/promises';import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {secretFindings,privateReleasePath,inspectZip} from './release-security.mjs';
export async function checkSourceSecrets(root=fileURLToPath(new URL('../',import.meta.url))){
 const paths=execFileSync('git',['ls-files','-z'],{cwd:root,stdio:'pipe'}).toString().split('\0').filter(Boolean),findings=[];
 for(const file of paths){
  let info;try{info=await lstat(resolve(root,file));}catch{continue;}if(info.isSymbolicLink()){findings.push({file,kind:'tracked_symlink'});continue;}if(!info.isFile()||info.size===0)continue;
  if(privateReleasePath(file)){findings.push({file,kind:'tracked_private_file'});continue;}
  if(info.size>16*1024*1024)continue;const bytes=await readFile(resolve(root,file));findings.push(...secretFindings(bytes,file));
  if(file.startsWith('public/downloads/')&&file.endsWith('.zip'))try{inspectZip(bytes,{label:file});}catch(error){findings.push(...(error.findings||[{file,kind:'unsafe_download_archive'}]));}
 }
 return {checkedFiles:paths.length,safeToCommit:findings.length===0,findings,scope:'Tracked working-tree files and public download archives; not proof that all historical commits or external stores are clean.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){const report=await checkSourceSecrets();console.log(JSON.stringify(report,null,2));if(!report.safeToCommit)process.exitCode=1;}
