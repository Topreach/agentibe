import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
function boxes(bytes,start=0,end=bytes.length){
 const result=[];for(let offset=start;offset+8<=end;){
  let size=bytes.readUInt32BE(offset),header=8;const type=bytes.toString('ascii',offset+4,offset+8);
  if(size===1){size=Number(bytes.readBigUInt64BE(offset+8));header=16;}else if(size===0)size=end-offset;
  assert.ok(Number.isSafeInteger(size)&&size>=header&&offset+size<=end,'Valid MP4 box bounds');
  result.push({type,start:offset+header,end:offset+size});offset+=size;
 }return result;
}
test('published overview contains a full-HD video track, independently of browser output scaling',async()=>{
 const data=await readFile(new URL('../public/media/agentibe-overview-v2.mp4',import.meta.url));
 const moov=boxes(data).find(box=>box.type==='moov');assert.ok(moov,'Movie metadata exists');
 const dimensions=boxes(data,moov.start,moov.end).filter(box=>box.type==='trak').flatMap(track=>{
  const header=boxes(data,track.start,track.end).find(box=>box.type==='tkhd');assert.ok(header);
  return [{width:data.readUInt32BE(header.end-8)/65536,height:data.readUInt32BE(header.end-4)/65536}];
 });
 assert.ok(dimensions.some(size=>size.width===1920&&size.height===1080),'Original 1920 × 1080 video track is retained');
});
