import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('shared administrator provisioning refuses piped passwords before using database configuration',()=>{
 const secret='fixture-password-never-log-this',result=spawnSync(process.execPath,['scripts/shared-admin-account.mjs','admin@example.com'],{input:secret,encoding:'utf8',env:{...process.env,AGENTIBE_SHARED_DATABASE_URL:'invalid:'}});
 assert.equal(result.status,1);assert.ok(!(result.stdout+result.stderr).includes(secret));assert.match(result.stderr,/provisioning could not complete/);
});
