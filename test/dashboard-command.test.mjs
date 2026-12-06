import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
test('dashboard retries preserve a command identifier while edits and separate forms receive new identifiers',async()=>{
 const source=(await readFile(new URL('../public/app.js',import.meta.url),'utf8')).split('\n')[0];
 const context=vm.createContext({crypto:webcrypto});vm.runInContext(source,context);
 const form={},input={action:'support_open',subject:'Connection help',message:'Please help.'};
 const first=context.dashboardCommandInput(form,input),retry=context.dashboardCommandInput(form,{...input});
 assert.equal(first.requestId,retry.requestId);assert.equal(input.requestId,undefined);
 assert.notEqual(context.dashboardCommandInput(form,{...input,message:'Changed request.'}).requestId,first.requestId);
 assert.notEqual(context.dashboardCommandInput({},input).requestId,first.requestId);
});
