import test from 'node:test';import assert from 'node:assert/strict';
import {packageZip} from '../scripts/build-role-packages.mjs';import {safeReleaseName,privateReleasePath,secretFindings,inspectZip} from '../scripts/release-security.mjs';
test('release paths reject traversal and exclude credentials, local data and native binaries',()=>{
 for(const path of ['../secret','C:/secret','dir/../secret','dir\\secret','/absolute','dir//file'])assert.equal(safeReleaseName(path),false,path);
 for(const path of ['.env.local','backend/.env','deploy/shared.env','deploy/provider-0.private','work/private.json','.git/config','node_modules/a.js','public/store.sqlite','deploy/shared-keyring.json','public/app.apk'])assert.equal(privateReleasePath(path),true,path);
 assert.equal(privateReleasePath('.env.example'),false);assert.equal(privateReleasePath('.env.local.example'),false);assert.equal(privateReleasePath('backend/src/shared/credentials.mjs'),false);
});
test('secret findings report file and line without exposing matched key material',()=>{
 const secret='sk-proj-'+('a'.repeat(48)),findings=secretFindings('first line\nOPENAI_API_KEY='+secret,'fixture.env');assert.equal(findings[0].line,2);assert.equal(findings[0].kind,'api_key');assert(!JSON.stringify(findings).includes(secret));assert.deepEqual(secretFindings('OPENAI_API_KEY=replace-me','template'),[]);
});
test('archive inspection accepts regular safe packages and rejects hidden credentials and traversal',()=>{
 assert.deepEqual(inspectZip(packageZip([{name:'src/app.js',data:'export const ready=true;'}])).map(e=>e.name),['src/app.js']);
 assert.throws(()=>inspectZip(packageZip([{name:'.env.local',data:'private'}])),/Unsafe or private/);
 assert.throws(()=>inspectZip(packageZip([{name:'src/config.js',data:'sk-proj-'+('b'.repeat(48))}])),/Credential-like/);
 const bad=Buffer.from(packageZip([{name:'safe.txt',data:'ok'}]));for(let i=0;i<bad.length-8;i++)if(bad.subarray(i,i+8).toString()==='safe.txt')bad.write('../x.env',i,'utf8');assert.throws(()=>inspectZip(bad),/Unsafe or private/);
});
test('nested archives are inspected and archive declarations cannot bypass size or payload checks',()=>{
 const nested=packageZip([{name:'bundle.zip',data:packageZip([{name:'.env',data:'private'}])}]);assert.throws(()=>inspectZip(nested),/Unsafe or private/);
 const huge=Buffer.from(packageZip([{name:'safe.txt',data:'small'}])),central=huge.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));huge.writeUInt32LE(20*1024*1024,central+24);assert.throws(()=>inspectZip(huge),/expanded-size/);
 assert.throws(()=>inspectZip(Buffer.from('not an archive')),/directory/);
 const original=packageZip([{name:'safe.txt',data:'hidden payload'}]),fakeEnd=Buffer.alloc(22);fakeEnd.writeUInt32LE(0x06054b50);fakeEnd.writeUInt32LE(original.length,16);assert.throws(()=>inspectZip(Buffer.concat([original,fakeEnd])),/Unreferenced/);
});
