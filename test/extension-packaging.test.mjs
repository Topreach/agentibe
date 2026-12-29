import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {packageZip} from '../scripts/build-role-packages.mjs';

test('extension ZIP stores compressed payloads and reproducible central directory offsets',()=>{
  const entries=[{name:'manifest.json',data:'{"manifest_version":3}'},{name:'icons/icon16.png',data:Buffer.from([1,2,3,4])}],zip=packageZip(entries);
  assert.deepEqual(zip,packageZip(entries));let offset=0;
  for(const entry of entries){assert.equal(zip.readUInt32LE(offset),0x04034b50);const length=zip.readUInt32LE(offset+18),nameLength=zip.readUInt16LE(offset+26),start=offset+30+nameLength;assert.equal(zip.subarray(offset+30,start).toString(),entry.name);assert.deepEqual(inflateRawSync(zip.subarray(start,start+length)),Buffer.from(entry.data));offset=start+length;}
  assert.equal(zip.readUInt32LE(offset),0x02014b50);assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);assert.equal(zip.readUInt32LE(zip.length-6),offset);
});
test('extension packages reject traversal and duplicate filenames',()=>{
  for(const name of ['../secret','/absolute','dir/../secret','dir//file','./file'])assert.throws(()=>packageZip([{name,data:''}]));
  assert.throws(()=>packageZip([{name:'manifest.json',data:''},{name:'manifest.json',data:''}]));
});
test('ZIP CRC matches the standard check vector used by independent readers',()=>{
  const zip=packageZip([{name:'check.txt',data:'123456789'}]);
  assert.equal(zip.readUInt32LE(14),0xcbf43926);
});
