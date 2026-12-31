import test from 'node:test';
import assert from 'node:assert/strict';
import {browserstackOrigin,credentialState,validateCloudConfig,capabilities} from '../mobile/scripts/browserstack-policy.mjs';
const config={framework:'playwright',platforms:[{os:'Windows',osVersion:'11',browserName:'chrome',browserVersion:'latest'}],selfHeal:false,video:false,debug:false,networkLogs:false,consoleLogs:'disable',projectName:'Agentibe',buildName:'Synthetic policy test'};
test('cloud preflight reveals missing names without credential values',()=>{
 assert.deepEqual(credentialState({}),{cloudReady:false,missing:['BROWSERSTACK_USERNAME','BROWSERSTACK_ACCESS_KEY']});
 const state=credentialState({BROWSERSTACK_USERNAME:'fixture-user',BROWSERSTACK_ACCESS_KEY:'fixture-access'});
 assert.equal(state.cloudReady,true);assert.ok(!JSON.stringify(state).includes('fixture-access'));
 assert.throws(()=>capabilities(config,{}, {version:'1.66.1',name:'synthetic'}));
});
test('cloud target rejects private literals, local names, credentials and URL paths',()=>{
 assert.equal(browserstackOrigin('https://agentibe.com'),'https://agentibe.com');
 for(const url of ['http://agentibe.com','https://localhost','https://127.0.0.1','https://u:p@agentibe.com','https://agentibe.com/buy'])assert.throws(()=>browserstackOrigin(url));
});
test('cloud config cannot silently enable extra captures, self-healing or tracked credentials',()=>{
 for(const change of [{video:true},{selfHeal:true},{networkLogs:true},{userName:'fixture-user'},{accessKey:'fixture-access'}])assert.throws(()=>validateCloudConfig({...config,...change}));
 const caps=capabilities(config,{BROWSERSTACK_USERNAME:'fixture-user',BROWSERSTACK_ACCESS_KEY:'fixture-access'},{version:'1.66.1',name:'synthetic'});
 assert.equal(caps['browserstack.video'],false);assert.equal(caps['browserstack.local'],false);assert.equal(caps.selfHeal,false);assert.equal(caps.browser,'chrome');
});
