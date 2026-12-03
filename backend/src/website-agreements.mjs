import {createHash} from 'node:crypto';
import {categorySchedule,usableAgreement} from './commission-rates.mjs';
export const agreementHash=agreement=>agreement?createHash('sha256').update(JSON.stringify(agreement)).digest('hex'):null;
export function websiteEntry(account,reference){return Object.values(account.websiteAgreements||{}).find(entry=>entry.websiteId===reference||entry.accountWebsiteId===reference)||null;}
function project(agreement,entry){if(agreement?.kind!=='category_schedule')return agreement;return {kind:agreement.kind,version:agreement.version,currency:agreement.currency,eligibleBasis:agreement.eligibleBasis,rules:agreement.rules.filter(r=>r.websiteId===entry.websiteId||r.websiteId===entry.accountWebsiteId),unresolvedWebsiteIds:(agreement.unresolvedWebsiteIds||[]).filter(id=>id===entry.websiteId||id===entry.accountWebsiteId)};}
export function websiteAgreementMatches(agreement,entry){return agreement?.kind==='category_schedule'&&usableAgreement(entry.agreement)&&JSON.stringify(project(agreement,entry))===JSON.stringify(project(entry.agreement,entry));}
export function syncWebsiteAgreements(account,draft,now){
 const entries=account.websiteAgreements||={},oldAcceptance=account.commissionAcceptance;
 for(const site of draft.websites){const schedule=categorySchedule({websites:[site]},account.commissionRateOverrides||{}),accountSite=(account.websites||[]).find(s=>new URL(s.url).origin===new URL(site.url).origin);const prior=websiteEntry(account,site.id)||Object.values(entries).find(e=>e.url===site.url),same=prior?.agreement?.id===schedule.id;
  const entry={...(prior||{}),websiteId:site.id,accountWebsiteId:accountSite?.id||site.id,url:site.url,agreement:same?prior.agreement:{...schedule,at:now}};
  if(prior?.agreement&&!same)entry.history=[...(prior.history||[]),structuredClone(prior.agreement)];
  if(!prior?.acceptance&&oldAcceptance?.agreement&&agreementHash(oldAcceptance.agreement)===oldAcceptance.agreementFingerprint&&websiteAgreementMatches(oldAcceptance.agreement,entry)){entry.acceptance={...structuredClone(oldAcceptance),agreementFingerprint:agreementHash(entry.agreement),agreement:structuredClone(entry.agreement),migratedFrom:oldAcceptance.agreementFingerprint};}
  entries[site.id]=entry;
 }
 account.websiteAgreements=entries;return entries;
}
export function changedWebsiteIds(before,after){const old=new Map((before?.websites||[]).map(s=>[s.id,s])),next=new Map((after?.websites||[]).map(s=>[s.id,s]));const ids=new Set([...old.keys(),...next.keys()]);if(JSON.stringify(before?.business||{})!==JSON.stringify(after?.business||{}))return [...ids];const config=s=>s?JSON.stringify({url:s.url,productSystem:s.productSystem,configurationDraft:s.configurationDraft||null}):null;return [...ids].filter(id=>config(old.get(id))!==config(next.get(id)));}
