import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePrivacy,publicPrivacy} from '../src/privacy-policy.mjs';

const input={operatorName:'Example Operator',operatorAddress:'Example address',jurisdiction:'Example jurisdiction',contactEmail:'privacy@example.com',retentionDays:365,retentionReason:'Retain necessary transaction and dispute evidence.',published:true};
test('publication requires a complete operator identity and an explicit retention policy',()=>{
 for(const patch of [{operatorName:''},{operatorAddress:''},{jurisdiction:''},{contactEmail:'invalid'},{retentionDays:0},{retentionDays:1.5},{retentionDays:36501},{retentionReason:'short'},{published:'true'}])assert.throws(()=>validatePrivacy({...input,...patch}));
 const approved=validatePrivacy(input);assert.equal(publicPrivacy(approved,7).configured,true);assert.equal(publicPrivacy(approved,7).revision,7);
});
test('unpublished operator details and unknown configuration fields remain private',()=>{
 assert.deepEqual(publicPrivacy({...input,published:false,secret:'private'},2),{configured:false,revision:2,published:false});
 assert.equal(publicPrivacy({...input,secret:'private'}).secret,undefined);
 assert.equal(publicPrivacy().configured,false);
});
