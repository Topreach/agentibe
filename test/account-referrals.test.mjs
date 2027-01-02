import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedAccountReferral,accountReferralSummary} from '../backend/src/account-referrals.mjs';
import {BuyerAuth} from '../backend/src/buyer-auth.mjs';
import {SupplierAuth} from '../backend/src/supplier-auth.mjs';
import {registrationTerms} from '../backend/src/supplier-registration.mjs';

test('referral input is optional, bounded and explicitly confirmed',()=>{
 assert.equal(confirmedAccountReferral({}),null);
 assert.equal(confirmedAccountReferral({referralCode:'',referralConfirmed:false}),null);
 const claim=confirmedAccountReferral({referralCode:'agency-42',referralConfirmed:true},0);
 assert.deepEqual(claim,{code:'AGENCY-42',status:'pending_verification',confirmedAt:'1970-01-01T00:00:00.000Z'});
 for(const input of [{referralCode:'abc'},{referralCode:'abc',referralConfirmed:'true'},{referralCode:'x'.repeat(65),referralConfirmed:true},{referralCode:'<script>',referralConfirmed:true},{referralCode:[],referralConfirmed:true}])assert.throws(()=>confirmedAccountReferral(input));
});

test('email buyer referral persists; invalid confirmation creates no account and login cannot overwrite',async()=>{
 const auth=new BuyerAuth({file:':memory:'});try{
 const input={email:'buyer@example.com',password:'a-long-fixture-password',referralCode:'agency-42',referralConfirmed:true};
 await assert.rejects(()=>auth.enter('signup',{...input,referralConfirmed:false}));
 assert.equal(auth.db.prepare('SELECT count(*) AS n FROM buyer_users').get().n,0);
 const signed=await auth.enter('signup',input);assert.equal(signed.user.referrals.referredBy.code,'AGENCY-42');
 assert.equal(auth.publicUser(auth.session(signed.token)).referrals.referredBy.code,'AGENCY-42');
 await assert.rejects(()=>auth.enter('login',input));
 const logged=await auth.enter('login',{email:input.email,password:input.password});assert.equal(logged.user.referrals.referredBy.code,'AGENCY-42');
 }finally{auth.close();}
});

test('Google stores an introduction only for a newly created buyer',()=>{
 const auth=new BuyerAuth({file:':memory:'});try{
 const profile={sub:'fixture-google',email:'fixture@gmail.com',email_verified:true};
 const first=auth.google(profile,{referralCode:'agency-one',referralConfirmed:true});
 const next=auth.google(profile,{referralCode:'agency-two',referralConfirmed:true});
 assert.equal(next.user.id,first.user.id);assert.equal(next.user.referrals.referredBy.code,'AGENCY-ONE');
 const old=auth.google({sub:'old-google',email:'old@gmail.com',email_verified:true});
 assert.equal(auth.google({sub:'old-google',email:'old@gmail.com',email_verified:true},{referralCode:'agency-two',referralConfirmed:true}).user.referrals.referredBy,null);
 assert.equal(old.user.referrals.rewardsEnabled,false);
 }finally{auth.close();}
});

test('supplier signup retains confirmed referrer alongside independently accepted terms',async()=>{
 const auth=new SupplierAuth({file:':memory:'});try{
 const input={email:'owner@shop.example',password:'a-long-fixture-password',confirmPassword:'a-long-fixture-password',companyName:'Fixture shop',companyWebsite:'https://shop.example',representativeName:'Fixture Owner',position:'Owner',businessType:'ecommerce',offerings:'Office chairs',country:'BH',termsAccepted:true,termsVersion:registrationTerms.version,referralCode:'agency-42',referralConfirmed:true};
 const result=await auth.enter('signup',{email:input.email,password:input.password},'a'.repeat(64),'fixture',[input.companyWebsite],input);
 assert.equal(result.user.referrals.referredBy.code,'AGENCY-42');assert.equal(result.user.referrals.rewardsEnabled,false);
 const raw=JSON.parse(auth.db.prepare('SELECT profile_json FROM supplier_registration WHERE user_id=?').get(result.user.id).profile_json);
 assert.equal(raw.termsVersion,registrationTerms.version);assert.equal(raw.accountReferral.status,'pending_verification');
 }finally{auth.close();}
});
test('each role receives stable public invitation links without identity or reward disclosure',()=>{
 const a=accountReferralSummary('buyer','buyer-one'),again=accountReferralSummary('buyer','buyer-one'),b=accountReferralSummary('supplier','buyer-one');
 assert.equal(a.code,again.code);assert.notEqual(a.code,b.code);
 assert.match(a.buyerPath,/^\/buyer\/login\?mode=signup&ref=AG-[A-F0-9]{24}$/);
 assert.match(a.supplierPath,/^\/supplier\/register\?ref=AG-[A-F0-9]{24}$/);
 assert.equal(a.rewardsEnabled,false);assert.equal(a.referredBy,null);
 assert.ok(!JSON.stringify(a).includes('buyer-one'));
 assert.throws(()=>accountReferralSummary('admin','one'));
});
