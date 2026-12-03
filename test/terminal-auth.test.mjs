import test from 'node:test';
import assert from 'node:assert/strict';
import {PassThrough} from 'node:stream';
import {environmentInfo,hiddenPassword,cliRequest,terminalSignIn} from '../supplier-connectors/node/node-init/terminal-auth.mjs';
test('OS detection supports Windows, Linux distributions and macOS with required Node',()=>{
 for(const system of ['win32','linux','darwin'])assert.ok(environmentInfo({system,node:'22.16.0'}).system);
 assert.throws(()=>environmentInfo({system:'freebsd',node:'24.0.0'}),/Windows/);
 assert.throws(()=>environmentInfo({system:'linux',node:'20.0.0'}),/22/);
});
test('password input is hidden, handles deletion and restores terminal mode',async()=>{
 const input=new PassThrough();input.isTTY=true;input.isRaw=false;input.setRawMode=value=>input.isRaw=value;
 const output=new PassThrough();let printed='';output.on('data',chunk=>printed+=chunk);
 const pending=hiddenPassword({input,output});
 input.emit('keypress','s',{name:'s'});input.emit('keypress','x',{name:'x'});input.emit('keypress','',{name:'backspace'});input.emit('keypress','ecret',{name:undefined});input.emit('keypress','\r',{name:'return'});
 assert.equal(await pending,'secret');assert.equal(input.isRaw,false);assert.ok(!printed.includes('secret'));assert.equal(input.listenerCount('keypress'),0);
});
test('password input refuses pipes and cleans up on cancellation',async()=>{
 assert.throws(()=>hiddenPassword({input:new PassThrough(),output:new PassThrough()}),/interactive/);
 const input=new PassThrough();input.isTTY=true;input.setRawMode=value=>input.isRaw=value;
 const promise=hiddenPassword({input,output:new PassThrough()});input.emit('keypress','',{ctrl:true,name:'c'});
 await assert.rejects(promise,/cancelled/);assert.equal(input.isRaw,false);
});
test('terminal requests do not follow credential-bearing redirects',async()=>{
 await cliRequest('https://agentibe.example','/v1/cli/login',{email:'owner@example.test',password:'fixture'}, {fetcher:async(url,options)=>{assert.equal(options.redirect,'error');assert.ok(!url.includes('fixture'));return {ok:true,json:async()=>({setupToken:'test'})};}});
});
test('terminal approval uses eligible website and separate explicit agreements',async()=>{
 const answers=['owner@example.test','1','goods','YES','YES'],calls=[];
 const io={question:async()=>answers.shift(),pause(){},resume(){}};
 const session=await terminalSignIn(io,'https://agentibe.example',{passwordPrompt:async()=>'fixture-password',request:async(server,path,body,options)=>{calls.push({path,body,options});if(path.endsWith('/login'))return {setupToken:'temporary'};if(path.endsWith('/websites'))return {websites:[{id:'site',url:'https://supplier.example',available:true,connected:false}]};return {website:'https://supplier.example',commissionText:'5% fixture',agreementFingerprint:'fingerprint',authorisation:{version:'v1',purpose:'Public catalogue',consent:'Read only'}};}});
 assert.equal(session.websiteId,'site');assert.equal(session.confirmApiUse,true);assert.equal(session.confirmCommission,true);assert.ok(!JSON.stringify(session).includes('fixture-password'));assert.equal(calls[2].options.token,'temporary');
});

test('npm discovery handles adjacent Windows and Unix global layouts without shell execution',async()=>{
 const {npmLocation}=await import('../supplier-connectors/node/node-init/npm-location.mjs');
 const {join,dirname,resolve}=await import('node:path');
 const executable=resolve('fixture runtime','bin','node');
 for(const desired of [join(dirname(executable),'node_modules/npm/bin/npm-cli.js'),join(dirname(executable),'../lib/node_modules/npm/bin/npm-cli.js')]){
  const found=await npmLocation({execPath:executable,env:{},exists:async name=>name===desired});assert.equal(found,resolve(desired));
 }
 await assert.rejects(()=>npmLocation({execPath:executable,env:{},exists:async()=>false}),/npm CLI unavailable/);
 assert.ok((await npmLocation()).endsWith('npm-cli.js'));
});
