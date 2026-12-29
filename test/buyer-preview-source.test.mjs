import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sourceDigest} from '../backend/src/source-digest.mjs';
import {createHash} from 'node:crypto';

test('homepage Buyer Bot preview is captured from the current real application source',async()=>{
 const root=new URL('../',import.meta.url),snapshot=JSON.parse(await readFile(new URL('public/buyer-workspace-preview.json',root),'utf8'));
 assert.equal(snapshot.route,'/buy');
 for(const source of snapshot.sources){const bytes=await readFile(new URL(source.path,root)),hash=source.encoding==='binary'?createHash('sha256').update(bytes).digest('hex'):sourceDigest(bytes);assert.equal(hash,source.sha256,'Regenerate Buyer Bot screenshots after changing '+source.path);}
 for(const [name,width,height]of [['desktop',1440,1000],['phone',390,844]]){const bytes=await readFile(new URL('public/buyer-workspace-preview-'+name+'.png',root));assert.equal(bytes.readUInt32BE(16),width);assert.equal(bytes.readUInt32BE(20),height);}
});
