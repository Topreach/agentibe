import test from 'node:test';
import assert from 'node:assert/strict';
import {backupTarget,runBackup} from '../scripts/shared-backup.mjs';

test('shared backup selects only a local database and never includes credentials in its plan',()=>{
  assert.deepEqual(backupTarget('postgresql://agentibe:private@127.0.0.1:5432/agentibe_cutover'),{database:'agentibe_cutover',port:5432});
  for(const url of ['postgresql://remote.example/db','https://localhost/db','postgresql://localhost/db?options=unsafe','postgresql://localhost/db%2Fother','postgresql://localhost/','postgresql://localhost/db#fragment'])assert.throws(()=>backupTarget(url));
});
test('shared backup refuses to execute outside the root Linux host',()=>{
  if(process.platform!=='linux'||process.getuid?.()!==0)assert.throws(()=>runBackup(),/root on the Ubuntu/);
});
