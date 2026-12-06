import {randomUUID} from 'node:crypto';
import {categorySchedule} from './commission-rates.mjs';
import {agreementHash,syncWebsiteAgreements} from './website-agreements.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function percentageBps(value){
 if(typeof value!=='string'||! /^(?:0|[1-9]\d?|100)(?:\.\d{1,2})?$/.test(value))throw fail('Enter a percentage from 0.01 to 100 with at most two decimal places.');
 const [whole,decimal='']=value.split('.'),bps=Number(whole)*100+Number(decimal.padEnd(2,'0'));if(bps<1||bps>10000)throw fail('Enter a percentage from 0.01 to 100.');return bps;
}
const percent=bps=>Number.isInteger(bps)?(bps/100).toFixed(2):'';
export function validateCommissionChange(input){
 if(!input||Array.isArray(input)||!['set_rule','set_flat'].includes(input.action)||input.confirm!==true)throw fail('Confirm the proposed commission change.');
 if(typeof input.expectedFingerprint!=='string'||! /^[a-f0-9]{64}$/.test(input.expectedFingerprint))throw fail('Reload the current commission agreement.',409);
 if(typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>500||input.reason.includes('\0'))throw fail('Record a change reason or policy reference of up to 500 characters.');
 const result={action:input.action,expectedFingerprint:input.expectedFingerprint,rateBps:percentageBps(input.ratePercent),reason:input.reason.trim()};
 if(input.action==='set_rule'){if(typeof input.ruleKey!=='string'||!input.ruleKey||input.ruleKey.length>300)throw fail('Choose a current commission rule.');result.ruleKey=input.ruleKey;result.wholesaleRateBps=input.wholesalePercent===null||input.wholesalePercent===undefined||input.wholesalePercent===''?null:percentageBps(input.wholesalePercent);}
 return result;
}
function agreementView(agreement){return agreement?{id:agreement.id,kind:agreement.kind||'flat',at:agreement.at||null,currency:agreement.currency,eligibleBasis:agreement.eligibleBasis,ratePercent:percent(agreement.rateBps),rules:(agreement.rules||[]).map(r=>({key:r.key,websiteId:r.websiteId,website:r.website,category:r.category,groupId:r.groupId,label:r.label,status:r.status,ratePercent:percent(r.rateBps),wholesalePercent:percent(r.wholesaleRateBps)}))}:null;}
export function commissionManagementSnapshot(account){
 return {supplierId:account.id,companyName:account.profile?.businessName||'Supplier',fingerprint:agreementHash(account.agreement),agreement:agreementView(account.agreement),history:(account.agreementHistory||[]).slice(-20).reverse().map(agreementView),decisions:(account.commissionRateDecisions||[]).slice(-20).reverse(),historyScope:'latest_20_agreement_versions',payer:'supplier',requiresSupplierAcceptance:true,historicalSalesUnchanged:true};
}
/** Called only inside the authenticated account mutation transaction/queue. */
export function reviseCommissionAccount(account,draft,input,actor,now){
 const change=validateCommissionChange(input),prior=account.agreement;if(agreementHash(prior)!==change.expectedFingerprint)throw fail('Commission terms changed. Refresh before saving.',409);if(!prior)throw fail('Complete the supplier commission setup first.',409);
 if(change.action==='set_rule'){
  if(prior.kind!=='category_schedule')throw fail('This supplier has a flat agreement. Use its flat-rate control.');
  if(!draft||categorySchedule(draft,account.commissionRateOverrides||{}).id!==prior.id)throw fail('Supplier offerings changed. Refresh the supplier setup before editing rates.',409);
  const rule=prior.rules.find(r=>r.key===change.ruleKey),current=draft&&categorySchedule(draft).rules.find(r=>r.key===change.ruleKey);
  if(!rule||!current||current.website!==rule.website||current.websiteId!==rule.websiteId)throw fail('The website offering changed. Refresh the supplier setup.',409);
  if(rule.category==='goods'&&change.wholesaleRateBps===null)throw fail('Enter the wholesale percentage for this goods offering.');if(rule.category!=='goods'&&change.wholesaleRateBps!==null)throw fail('Wholesale applies to goods only.');
  (account.commissionRateOverrides||={})[rule.key]={rateBps:change.rateBps,wholesaleRateBps:change.wholesaleRateBps,evidenceRef:change.reason,approvedBy:actor.id,at:now};
  (account.agreementHistory||=[]).push(structuredClone(prior));account.agreement={...categorySchedule(draft,account.commissionRateOverrides),at:now};syncWebsiteAgreements(account,draft,now);
 }else{
  if(prior.kind==='category_schedule'||Object.keys(account.websiteAgreements||{}).length)throw fail('Use the individual website/category controls for this supplier.');
  (account.agreementHistory||=[]).push(structuredClone(prior));account.agreement={...prior,id:'commission-'+randomUUID(),rateBps:change.rateBps,evidenceRef:change.reason,at:now};
 }
 account.commissionRateDecisions=[...(account.commissionRateDecisions||[]).slice(-19),{actorId:actor.id,at:now,reason:change.reason,ruleKey:change.ruleKey||null,ratePercent:percent(change.rateBps),wholesalePercent:percent(change.wholesaleRateBps),previousFingerprint:change.expectedFingerprint,fingerprint:agreementHash(account.agreement)}];
 return {supplierId:account.id,fingerprint:agreementHash(account.agreement),reason:change.reason,requiresSupplierAcceptance:true,historicalSalesUnchanged:true};
}
