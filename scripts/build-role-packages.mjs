import {readFile,mkdir,writeFile,readdir,rm,copyFile} from 'node:fs/promises';
import {resolve,join,relative,isAbsolute} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {deflateRawSync} from 'node:zlib';

function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
// Small deterministic ZIP writer: only explicit first-party files, no symlinks,
// external commands, dependencies, timestamps or private-directory traversal.
export function packageZip(entries){
  const local=[],central=[];let offset=0;const names=new Set();
  for(const {name,data} of entries){
    if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.startsWith('/')||name.split('/').some(part=>!part||part==='..'||part==='.')||names.has(name))throw Error('Invalid package entry.');
    names.add(name);const filename=Buffer.from(name),bytes=Buffer.from(data),compressed=deflateRawSync(bytes),crc=crc32(bytes);
    if(bytes.length>16*1024*1024)throw Error('Extension entry exceeds packaging limit.');
    const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(bytes.length,22);header.writeUInt16LE(filename.length,26);
    const directory=Buffer.alloc(46);directory.writeUInt32LE(0x02014b50);directory.writeUInt16LE(20,4);directory.writeUInt16LE(20,6);directory.writeUInt16LE(8,10);directory.writeUInt16LE(33,14);directory.writeUInt32LE(crc,16);directory.writeUInt32LE(compressed.length,20);directory.writeUInt32LE(bytes.length,24);directory.writeUInt16LE(filename.length,28);directory.writeUInt32LE(offset,42);
    local.push(header,filename,compressed);central.push(directory,filename);offset+=header.length+filename.length+compressed.length;
  }
  if(entries.length>65535)throw Error('Too many extension files.');
  const index=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(index.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,index,end]);
}
export async function buildExtensions(root=fileURLToPath(new URL('../',import.meta.url))){
  const dist=resolve(root,'extensions/dist'),downloads=join(root,'public/downloads');await mkdir(downloads,{recursive:true});
  for(const browser of ['chrome','firefox'])for(const role of ['buyer','seller']){
    const source=join(root,'extensions',role),target=resolve(dist,browser,role),part=relative(dist,target);
    if(!part||part.startsWith('..')||isAbsolute(part))throw Error('Invalid extension destination.');
    const manifest=JSON.parse(await readFile(join(source,'manifest.json'),'utf8'));
    if(browser==='firefox'){
      manifest.browser_specific_settings={gecko:{id:`agentibe-${role}@agentibe.com`,strict_min_version:'142.0',data_collection_permissions:{required:role==='buyer'?['searchTerms']:['authenticationInfo','personallyIdentifyingInfo','personalCommunications']}}};
      if(role==='seller')manifest.background={scripts:['background.js']};
    }
    const names=['popup.html','popup.css','popup.js',...(role==='seller'?['background.js']:[])];
    for(const entry of await readdir(join(source,'icons'),{withFileTypes:true})){if(!entry.isFile()||!/^icon\d+\.png$/.test(entry.name))throw Error('Unexpected icon entry.');names.push('icons/'+entry.name);}
    const entries=[{name:'manifest.json',data:Buffer.from(JSON.stringify(manifest,null,2)+'\n')},...await Promise.all(names.sort().map(async name=>({name,data:await readFile(join(source,name))})))];
    await rm(target,{recursive:true,force:true});await mkdir(join(target,'icons'),{recursive:true});
    for(const entry of entries)await writeFile(join(target,entry.name),entry.data);
    const file=join(downloads,`agentibe-${role}-${browser}-extension.zip`);await writeFile(file,packageZip(entries));
    if(browser==='chrome')await copyFile(file,join(downloads,`agentibe-${role}-extension.zip`));
  }
  const legacyNames=['manifest.json','app.html','app.css','app.js','buyer-chat.js','role-workspace.js','icon.svg','brand.css','agentibe-logo.png','agentibe-logo-icon.png','buyer-home.jpg','buyer-development.jpg','buyer-electronics.jpg','buyer-furniture.jpg'];
  await writeFile(join(downloads,'agentibe-extension.zip'),packageZip(await Promise.all(legacyNames.map(async name=>({name,data:await readFile(join(root,'extension',name))})))));
  console.log('Built Buyer and Seller packages for Chrome/Edge and Firefox, plus the legacy preview. Store publication is separate.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)await buildExtensions();
