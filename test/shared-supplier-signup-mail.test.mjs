import test from 'node:test';
import assert from 'node:assert/strict';
import {SharedSupplierHttp} from '../backend/src/shared/supplier-http.mjs';
import {registrationTerms} from '../backend/src/supplier-registration.mjs';

async function signup(accountMail){
 const registered={id:'registered-supplier',email:'owner@supplier.example'},calls=[];
 const auth={role:'supplier',store:{},onRegistered(){},session:async()=>null,claimed:async()=>false,enter:async(...args)=>{calls.push(args);return {user:registered,token:'a'.repeat(64)};}};
 const drafts={read:async()=>null,save:async()=>{}};
 const http=new SharedSupplierHttp({auth,drafts,enquiries:{},quotations:{},accountMail,clientAddress:()=> 'signup-test'});
 const input={email:registered.email,password:'Synthetic-password-for-tests',confirmPassword:'Synthetic-password-for-tests',companyName:'Synthetic supplier',companyWebsite:'https://supplier.example',representativeName:'Test owner',position:'Owner',businessType:'both',offerings:'Synthetic goods and services',country:'BH',termsAccepted:true,termsVersion:registrationTerms.version};
 let output;await http.handle({url:'/api/supplier-signup',method:'POST',headers:{host:'localhost','content-type':'application/json'}},{},{body:async()=>input,json:(_response,status,body,headers)=>output={status,body,headers}});
 return {output,calls,registered};
}
test('successful supplier signup automatically queues verification for the registered account',async()=>{
 const queued=[];const {output,calls,registered}=await signup({enabled:true,requestVerification:async(id,address)=>{queued.push({id,address});return {queued:true,message:'Verification queued'};}});
 assert.equal(output.status,200);assert.equal(calls.length,1);assert.equal(calls[0][0],'signup');assert.deepEqual(queued,[{id:registered.id,address:'signup-test'}]);assert.equal(output.body.verification.queued,true);assert.ok(output.headers['Set-Cookie'][0].includes('agentibe_supplier_session='));
});
test('unavailable mail preserves the newly created account and exposes retry status',async()=>{
 const {output}=await signup({enabled:true,requestVerification:async()=>{throw Error('Synthetic provider failure');}});
 assert.equal(output.status,200);assert.equal(output.body.user.id,'registered-supplier');assert.equal(output.body.verification.queued,false);assert.equal(output.body.verification.status,'unavailable');assert.doesNotMatch(JSON.stringify(output),/Synthetic provider failure/);
});
test('disabled sending does not silently claim verification was sent',async()=>{
 let sends=0;const {output}=await signup({enabled:false,requestVerification:async()=>{sends++;}});
 assert.equal(output.status,200);assert.equal(sends,0);assert.equal(output.body.verification.queued,false);assert.equal(output.body.verification.status,'not_configured');
});
