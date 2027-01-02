import {createHash} from 'node:crypto';

// An introduction code is public metadata, never an authentication credential
// or evidence of a sale, partner approval or payable commission.
export function confirmedAccountReferral(input, now=Date.now()) {
  const raw=input?.referralCode;
  if(raw===undefined||raw==='') {
    if(input?.referralConfirmed!==undefined&&typeof input.referralConfirmed!=='boolean')throw Object.assign(Error('Confirm or remove the referral code.'),{status:400});
    return null;
  }
  if(typeof raw!=='string'||raw.length>64||! /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(raw.trim()))throw Object.assign(Error('Use a referral code of 3–64 letters, numbers, hyphens or underscores.'),{status:400});
  if(input.referralConfirmed!==true)throw Object.assign(Error('Confirm the referrer or remove the optional referral code.'),{status:400});
  return {code:raw.trim().toUpperCase(),status:'pending_verification',confirmedAt:new Date(now).toISOString()};
}

export function accountReferralSummary(role,id,claim=null) {
  if(!['buyer','supplier'].includes(role)||typeof id!=='string'||!id)throw Error('Account identity required.');
  const code='AG-'+createHash('sha256').update('account-introduction:v1:'+role+':'+id).digest('hex').slice(0,24).toUpperCase();
  return {code,buyerPath:'/buyer/login?mode=signup&ref='+code,supplierPath:'/supplier/register?ref='+code,
    referredBy:claim?{code:claim.code,status:'pending_verification',confirmedAt:claim.confirmedAt}:null,
    rewardsEnabled:false,notice:'Introductions are subject to review. Sharing a link does not activate a partnership, grant account access or create earnings.'};
}
