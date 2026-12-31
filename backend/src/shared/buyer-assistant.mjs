import {requestLanguage} from '../account-language.mjs';
import {createHash} from 'node:crypto';
import {SharedAdmission} from './admission.mjs';
import {cookieValue,buyerContext} from '../role-access.mjs';
import {requestOrigin,requestClientAddress} from '../request-origin.mjs';
import {publicStorageError} from '../storage-errors.mjs';
import {converseWithBuyer,validateConversationInput} from '../buyer-conversation.mjs';
import {extractBuyerBrief} from '../buyer-brief.mjs';
import {answerOffer} from '../offer-evidence.mjs';
import {classifyAiOutcome} from '../ai-telemetry.mjs';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const paths=new Set(['/api/buyer-chat','/api/buyer-brief','/api/offer-answer','/api/buyer-followup']);
const surfaces={'/api/buyer-chat':'conversation','/api/buyer-brief':'brief','/api/offer-answer':'answer','/api/buyer-followup':'followup'};
export function sharedAiKeyProvider(){const key=process.env.OPENAI_API_KEY;if(typeof key!=='string'||!key.trim())throw fail('Buyer AI is not configured for the shared service. Configure its existing OpenAI credential.',503);return key.trim();}
/** Shared auth, counters and concurrency only: no SQLite or local credential-file fallback. */
export class SharedBuyerAssistant {
 constructor({store,buyers,commerce,publicOrigin,keyProvider=sharedAiKeyProvider,fetchImpl=fetch,converse=converseWithBuyer,extract=extractBuyerBrief,answer=answerOffer,limits={},telemetry=null}){
  const policy={concurrency:4,perBuyerHour:30,perAddressHour:60,platformHour:300,...limits};for(const [key,value]of Object.entries(policy))if(!Number.isInteger(value)||value<1||value>(key==='concurrency'?256:1000000))throw fail('Invalid shared AI capacity configuration.');
  Object.assign(this,{store,buyers,commerce,publicOrigin,keyProvider,fetchImpl,converse,extract,answer,policy,telemetry});this.admission=new SharedAdmission({store});
 }
 async limit(actor,address){const entries=[['buyer',actor,this.policy.perBuyerHour],['address',address,this.policy.perAddressHour],['platform','all',this.policy.platformHour]].map(([kind,value,max])=>({id:hash('buyer-ai:'+kind+':'+value),max})).sort((a,b)=>a.id.localeCompare(b.id));
  await this.store.transaction(async client=>{for(const item of entries){const row=(await client.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '1 hour') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 hour' ELSE agentibe_auth_limits.until_at END RETURNING count",[item.id])).rows[0];if(row.count>item.max)throw fail('Buyer AI request limit reached. Please retry later.',429);}});
 }
 async handle(request,response,{json,body}){
  const path=new URL(request.url,'http://local').pathname;if(!paths.has(path))return false;
  let lease,phase='validation';try{
   if(request.method!=='POST')throw fail('Use POST.',405);
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request,{publicOrigin:this.publicOrigin}))throw fail('Same-origin request required.',403);
   if(!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON content type required.',415);
   const access=await buyerContext(request,this.buyers),sourcing=path==='/api/buyer-chat'||path==='/api/buyer-brief';if(sourcing&&!access.user&&await this.buyers.guestUsed(access.guest))throw fail('Sign in to continue after your first guest search.',401);
   const raw=cookieValue(request,'agentibe_commerce_session'),owner=/^[a-f0-9]{64}$/.test(raw||'')?hash(raw):null;
   if(!sourcing&&!owner)throw fail('Search and select a current offer first.',404);
   const input=await body(request,path==='/api/buyer-chat'?8500000:16384);if(!input||typeof input!=='object'||Array.isArray(input))throw fail('Provide a JSON request object.');
   if(path==='/api/buyer-chat')validateConversationInput(input);
   if(path==='/api/buyer-brief'&&(typeof input.text!=='string'||!input.text.trim()||input.text.length>2000))throw fail('Describe your request in 1–2,000 characters.');
   if(!sourcing&&(typeof input.question!=='string'||!input.question.trim()||input.question.length>1000))throw fail('Ask a question of 1–1,000 characters.');
   phase='runtime';const address=requestClientAddress(request,{publicOrigin:this.publicOrigin}),actor=access.user?.id||owner||('guest-address:'+address);await this.limit(actor,address);
   lease=await this.admission.acquire('buyer-ai',this.policy.concurrency,{leaseMs:60000});if(!lease)throw fail('Buyer AI is busy. Please retry shortly.',429);
   const timeout=AbortSignal.timeout(55000),options={responseLanguage:requestLanguage(request),keyProvider:this.keyProvider,fetchImpl:(url,init)=>this.fetchImpl(url,{...init,signal:AbortSignal.any([init?.signal||timeout,timeout])})};let result;
   if(path==='/api/buyer-chat')result=await this.converse(input,options);
   else if(path==='/api/buyer-brief')result={brief:await this.extract(input.text,options)};
   else if(path==='/api/offer-answer'){const saved=await this.commerce.offer(input.offerToken,owner);result=await this.answer(await this.commerce.questionContext(saved,{owner}),input.question,options);}
   else {const selected=await this.commerce.focus.read(input.threadId,owner);if(input.expectedOfferId!==selected.focus.offerId||input.expectedSelectionId!==selected.focus.selectionId)throw fail('The selected offer changed. Review the selection and resend your question.',409);result=await this.answer(await this.commerce.questionContext(selected.saved,{owner}),input.question,options);const current=await this.commerce.focus.read(input.threadId,owner);if(current.focus.selectionId!==selected.focus.selectionId)throw fail('The selected offer changed while answering. Review the selection and resend your question.',409);result={...result,focus:selected.focus,searchPerformed:false};}
   await this.admission.assert(lease);if(this.telemetry)await this.telemetry.record(surfaces[path],'accepted').catch(()=>{});json(response,200,result);
  }catch(cause){const outcome=classifyAiOutcome(cause);if(outcome&&this.telemetry)await this.telemetry.record(surfaces[path],outcome).catch(()=>{});const ai=outcome==='ai_unavailable',error=publicStorageError(cause),status=ai?503:([400,401,403,404,405,409,413,415,429,503].includes(error.status)?error.status:phase==='validation'?(/exceeds/.test(error.message)?413:400):503);json(response,status,{error:status===503?'Agentibe could not answer right now. Please retry shortly or contact support.':error.message,...(status===401?{loginRequired:true}:{}),...(ai?{aiUnavailable:true}:{}),...(path==='/api/buyer-followup'?{selectionRetained:true,searchPerformed:false}:{})});
  }finally{if(lease)await this.admission.release(lease).catch(()=>{});}
  return true;
 }
}
