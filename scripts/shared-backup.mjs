import {spawnSync} from 'node:child_process';
import {readFileSync,readSync,lstatSync,mkdirSync,mkdtempSync,openSync,closeSync,copyFileSync,chmodSync,writeFileSync,unlinkSync} from 'node:fs';
import {resolve,join,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {parseEnv} from 'node:util';

export function backupTarget(value){
  let url;try{url=new URL(value);}catch{throw Error('A valid local PostgreSQL configuration is required.');}
  const database=decodeURIComponent(url.pathname.slice(1)),port=Number(url.port||5432);
  if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||!/^\w{1,63}$/.test(database)||!Number.isInteger(port)||port<1||port>65535||url.search||url.hash)throw Error('This backup supports a local PostgreSQL database with a simple database name only.');
  return {database,port};
}

function command(binary,args,options={}){
  const result=spawnSync(binary,args,{encoding:'utf8',...options});
  if(result.error||result.status!==0)throw Error('Backup prerequisite or command failed: '+binary+'. Inspect the service journal; no credentials were printed.');
  return result.stdout;
}
function privateFile(path){
  if(typeof path!=='string'||!isAbsolute(path))throw Error('Use absolute private configuration/key paths.');
  const info=lstatSync(path);
  if(!info.isFile()||info.isSymbolicLink()||(info.mode&0o077)!==0)throw Error('Configuration/key files must be regular private files.');
  return path;
}
function fileHash(path){
  const hash=createHash('sha256'),buffer=Buffer.alloc(1024*1024),fd=openSync(path,'r');
  try{for(let size;(size=readSync(fd,buffer,0,buffer.length,null))>0;)hash.update(buffer.subarray(0,size));}finally{closeSync(fd);}
  return hash.digest('hex');
}
function processEnvironment(service){
  const pid=command('systemctl',['show',service,'--property=MainPID','--value']).trim();
  if(!/^[1-9]\d*$/.test(pid))throw Error('Both shared services must be running before this backup.');
  return Object.fromEntries(readFileSync('/proc/'+pid+'/environ','utf8').split('\0').filter(Boolean).map(entry=>{const i=entry.indexOf('=');return [entry.slice(0,i),entry.slice(i+1)];}));
}

export function runBackup({root='/var/backups/agentibe',environmentFile='/etc/agentibe/shared.env'}={}){
  if(process.platform!=='linux'||process.getuid?.()!==0)throw Error('Run this script as root on the Ubuntu database host.');
  if(!isAbsolute(root))throw Error('Backup root must be absolute.');
  root=resolve(root);
  // Check every existing ancestor so a symlink cannot redirect secret copies.
  for(let parent=root;;parent=resolve(parent,'..')){
    try{const info=lstatSync(parent);if(info.isSymbolicLink()||!info.isDirectory()||info.uid!==0||(info.mode&0o022)!==0)throw Error('Backup path must have root-owned, non-writable, non-symlink ancestors.');}catch(error){if(error.code!=='ENOENT')throw error;}
    if(parent===resolve(parent,'..'))break;
  }
  mkdirSync(root,{recursive:true,mode:0o700});
  const rootInfo=lstatSync(root);if((rootInfo.mode&0o077)!==0)throw Error('Backup root must be private (0700).');
  const web=processEnvironment('agentibe-shared-web.service'),worker=processEnvironment('agentibe-shared-worker.service');
  if(!web.AGENTIBE_SHARED_DATABASE_URL||web.AGENTIBE_SHARED_DATABASE_URL!==worker.AGENTIBE_SHARED_DATABASE_URL||web.AGENTIBE_SHARED_KEYRING_FILE!==worker.AGENTIBE_SHARED_KEYRING_FILE)throw Error('Shared web and worker database/key-ring settings must agree.');
  const {database,port}=backupTarget(web.AGENTIBE_SHARED_DATABASE_URL);
  const keyring=privateFile(web.AGENTIBE_SHARED_KEYRING_FILE);privateFile(environmentFile);
  const savedEnvironment=parseEnv(readFileSync(environmentFile,'utf8'));
  for(const setting of ['AGENTIBE_SHARED_DATABASE_URL','AGENTIBE_SHARED_KEYRING_FILE','AGENTIBE_PUBLIC_ORIGIN'])if(!web[setting]||savedEnvironment[setting]!==web[setting]||worker[setting]!==web[setting])throw Error('Saved environment and running web/worker configuration must agree before backup.');
  const key=JSON.parse(readFileSync(keyring,'utf8'));if(!key.current||!key.keys)throw Error('Expected the shared runtime key ring.');
  // Refuse incomplete backups when enabled providers refer to additional private files.
  const extraFiles=Object.entries(web).filter(([name,value])=>name.startsWith('AGENTIBE_')&&name.endsWith('_FILE')&&value&&name!=='AGENTIBE_SHARED_KEYRING_FILE'&&name!=='AGENTIBE_ENV_FILE').map(([name,path])=>({name,path:privateFile(path)}));
  const directory=mkdtempSync(join(root,'shared-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'));chmodSync(directory,0o700);
  writeFileSync(join(directory,'INCOMPLETE'),'Backup has not completed. Do not use for recovery.\n',{mode:0o600});
  const dump=join(directory,'database.dump'),fd=openSync(dump,'wx',0o600);
  try{command('runuser',['--user','postgres','--','/usr/bin/pg_dump','--host=/var/run/postgresql','--port='+port,'--format=custom','--dbname='+database],{stdio:['ignore',fd,'pipe']});}finally{closeSync(fd);}
  const listing=command('/usr/bin/pg_restore',['--list',dump]);
  writeFileSync(join(directory,'archive-list.txt'),listing,{mode:0o600});
  for(const [source,name] of [[environmentFile,'shared.env'],[keyring,'shared-keyring.json'],...extraFiles.map((file,index)=>[file.path,'provider-'+index+'.private'])]){copyFileSync(source,join(directory,name));chmodSync(join(directory,name),0o600);}
  const services=command('systemctl',['show','agentibe-shared-web.service','agentibe-shared-worker.service','--property=Id,WorkingDirectory,ExecStart']);
  writeFileSync(join(directory,'release-services.txt'),services,{mode:0o600});
  const names=['database.dump','shared.env','shared-keyring.json','archive-list.txt','release-services.txt',...extraFiles.map((_,index)=>'provider-'+index+'.private')];
  for(const [source,name] of [[environmentFile,'shared.env'],[keyring,'shared-keyring.json'],...extraFiles.map((file,index)=>[file.path,'provider-'+index+'.private'])])if(fileHash(source)!==fileHash(join(directory,name)))throw Error('A private configuration file changed during backup; retry after configuration changes finish.');
  const files=names.map(name=>({name,sha256:fileHash(join(directory,name))}));
  const report={createdAt:new Date().toISOString(),database,port,format:'postgresql-custom',files,providerFiles:extraFiles.map((file,index)=>({setting:file.name,restorePath:file.path,backupName:'provider-'+index+'.private'})),restoreTested:false,offServerCopyVerified:false};
  writeFileSync(join(directory,'manifest.json'),JSON.stringify(report,null,2)+'\n',{mode:0o600});
  // Completion marker is separate; partial backups are retained for inspection.
  writeFileSync(join(directory,'COMPLETE'),'Archive listing and file hashes completed; an isolated restore is still required.\n',{mode:0o600});
  unlinkSync(join(directory,'INCOMPLETE'));
  console.log(JSON.stringify({backupDirectory:directory,database,archiveListed:true,restoreTested:false,offServerCopyVerified:false}));
  return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{if(process.argv.length>2)throw Error('No command arguments accepted. Configure AGENTIBE_BACKUP_ROOT if required.');runBackup({root:process.env.AGENTIBE_BACKUP_ROOT||'/var/backups/agentibe'});}catch{console.error('Shared backup failed. Check local database access, running services, private files and backup-root permissions. Incomplete directories are retained; no production service was stopped.');process.exitCode=1;}
}
