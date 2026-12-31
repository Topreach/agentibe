import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedOrigin,allowedRequest} from '../tools/live-check/policy.mjs';
test('live checker accepts only an explicit origin and opt-in loopback HTTP',()=>{
 assert.equal(checkedOrigin('https://agentibe.com'),'https://agentibe.com');
 for(const value of ['http://agentibe.com','https://u:p@agentibe.com','https://agentibe.com/buy','https://agentibe.com?token=x'])assert.throws(()=>checkedOrigin(value));
 assert.equal(checkedOrigin('http://127.0.0.1:4000',{allowLocal:true}),'http://127.0.0.1:4000');
 assert.throws(()=>checkedOrigin('http://other.example',{allowLocal:true}));
});
test('live browser boundary blocks writes, third parties and automatic video downloads',()=>{
 const origin='https://agentibe.com';
 for(const method of ['POST','PUT','PATCH','DELETE'])assert.equal(allowedRequest(origin+'/api/search',method,origin),false);
 assert.equal(allowedRequest('https://supplier.example/api','GET',origin),false);
 assert.equal(allowedRequest(origin+'/media/video.mp4','GET',origin),false);
 assert.equal(allowedRequest(origin+'/buy','GET',origin),true);
});
