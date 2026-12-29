import {inflateRawSync} from 'node:zlib';
export function safeReleaseName(name){return typeof name==='string'&&/^[a-zA-Z0-9_./-]+$/.test(name)&&!name.startsWith('/')&&name.split('/').every(part=>part&&part!=='.'&&part!=='..');}
export function privateReleasePath(name){
 const parts=String(name).replaceAll('\\','/').toLowerCase().split('/'),leaf=parts.at(-1);
 return parts.some(part=>['.git','node_modules','work','.aws','.codex','.agents','build','.gradle','deriveddata'].includes(part))||/^\.env(?:\.|$)/.test(leaf)&&!/^\.env(?:\.[a-z0-9_-]+)*\.example$/.test(leaf)||/\.(?:env|private|sqlite(?:-[a-z]+)?|db(?:-[a-z]+)?|key|pem|p12|pfx|jks|keystore|log|dump|backup|ipa|apk|aab)$/i.test(leaf)||/^(?:shared-keyring|service-account.*|account-store.*)\.json$/i.test(leaf);
}
export function secretFindings(bytes,file){
 const text=Buffer.from(bytes).toString('utf8'),rules=[['api_key',/\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}/g],['stripe_secret',/\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{20,}/g],['aws_access_key',/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g],['private_key',/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{32,}/g]];
 const findings=[];for(const [kind,rule] of rules)for(const match of text.matchAll(rule)){if(/^(?:sk-(?:test|fixture|example|placeholder)[-_])/i.test(match[0]))continue;findings.push({file,kind,line:text.slice(0,match.index).split('\n').length});}return findings;
}
// Inspect central-directory entries without extracting paths to the filesystem.
export function inspectZip(bytes,{label='archive',depth=0}={}){
 const data=Buffer.from(bytes);if(depth>2)throw Error('Nested archive inspection limit exceeded.');let end=-1;
 for(let i=data.length-22;i>=Math.max(0,data.length-65557);i--)if(data.readUInt32LE(i)===0x06054b50){end=i;break;}
 if(end<0||end+22+data.readUInt16LE(end+20)!==data.length||data.readUInt16LE(end+4)!==0||data.readUInt16LE(end+6)!==0)throw Error('Unsupported ZIP directory.');
 const count=data.readUInt16LE(end+10),directory=data.readUInt32LE(end+16),directorySize=data.readUInt32LE(end+12);if(count>4000||count===65535||data.readUInt16LE(end+8)!==count)throw Error('Archive entry limit exceeded.');if(directory+directorySize!==end)throw Error('Invalid ZIP directory span.');let offset=directory,total=0;const entries=[],seen=new Set(),ranges=[];
 for(let i=0;i<count;i++){
  if(offset+46>data.length||data.readUInt32LE(offset)!==0x02014b50)throw Error('Invalid ZIP directory.');
  const flags=data.readUInt16LE(offset+8),method=data.readUInt16LE(offset+10),packed=data.readUInt32LE(offset+20),size=data.readUInt32LE(offset+24),nameSize=data.readUInt16LE(offset+28),extra=data.readUInt16LE(offset+30),comment=data.readUInt16LE(offset+32),external=data.readUInt32LE(offset+38),local=data.readUInt32LE(offset+42),name=data.subarray(offset+46,offset+46+nameSize).toString('utf8');offset+=46+nameSize+extra+comment;
  const checked=name.endsWith('/')?name.slice(0,-1):name;if(!safeReleaseName(checked)||privateReleasePath(checked)||seen.has(name))throw Error('Unsafe or private archive entry in '+label);seen.add(name);
  if(((external>>>16)&0xf000)===0xa000||flags&1)throw Error('Symlink or encrypted ZIP entry is not allowed.');
  total+=size;if(size>16*1024*1024||total>128*1024*1024)throw Error('Archive expanded-size limit exceeded.');
  if(local+30>data.length||data.readUInt32LE(local)!==0x04034b50)throw Error('Invalid ZIP local header.');const start=local+30+data.readUInt16LE(local+26)+data.readUInt16LE(local+28);if(start+packed>data.length)throw Error('Invalid ZIP payload length.');
  if(data.subarray(local+30,local+30+data.readUInt16LE(local+26)).toString('utf8')!==name)throw Error('ZIP filename disagreement.');
  let localEnd=start+packed;if(flags&8){const signature=data.readUInt32LE(localEnd)===0x08074b50?4:0;localEnd+=12+signature;}if(localEnd>directory)throw Error('Invalid ZIP local payload span.');ranges.push([local,localEnd]);
  const raw=data.subarray(start,start+packed),content=method===0?raw:method===8?inflateRawSync(raw,{maxOutputLength:16*1024*1024}):null;if(!content||content.length!==size)throw Error('Unsupported or invalid ZIP payload.');
  const findings=secretFindings(content,label+'!'+name);if(findings.length){const error=Error('Credential-like data in archive.');error.findings=findings;throw error;}
  if(name.endsWith('.zip'))inspectZip(content,{label:label+'!'+name,depth:depth+1});if(!name.endsWith('/'))entries.push({name,size});
 }
 if(offset!==end)throw Error('Invalid ZIP directory size.');let covered=0;for(const [start,finish] of ranges.sort((a,b)=>a[0]-b[0])){if(start!==covered)throw Error('Unreferenced or overlapping ZIP payload.');covered=finish;}if(covered!==directory)throw Error('Unreferenced ZIP payload.');
 return entries;
}
