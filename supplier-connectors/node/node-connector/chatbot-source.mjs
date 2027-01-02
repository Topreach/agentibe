// Read-only adapter: the business chatbot selects catalogue IDs; prices,
// availability, media and URLs come from the business's authoritative source.
const fail=(message,status=503)=>Object.assign(Error(message),{status,chatbotBridgeError:true});
const id=value=>typeof value==='string'&&value.length>0&&value.length<=150&&!/[\x00-\x1f]/.test(value);

export function createChatbotSource({website,findCandidates,catalogue,timeoutMs=5500,maxConcurrent=4,now=()=>Date.now()}){
 const origin=new URL(website);
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.port||origin.search||origin.hash)throw Error('Use the authorised HTTPS business website.');
 if(typeof findCandidates!=='function'||typeof catalogue?.lookup!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<100||timeoutMs>6000||!Number.isInteger(maxConcurrent)||maxConcurrent<1||maxConcurrent>20)throw Error('Read-only chatbot search and catalogue lookup are required.');
 let active=0;
 async function bounded(signal,operation){
  if(active>=maxConcurrent)throw fail('Chatbot search is busy.',429);active++;
  const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)controller.abort();
  if(controller.signal.aborted){active--;signal?.removeEventListener('abort',abort);throw fail('Chatbot search cancelled.');}
  let timer;
  const work=Promise.resolve().then(()=>operation(controller.signal)).catch(error=>{throw error.chatbotBridgeError?error:fail('The chatbot catalogue is temporarily unavailable.');});
  // A provider ignoring cancellation retains its slot until it actually finishes.
  work.then(()=>{active--;},()=>{active--;});
  try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(fail('Chatbot search timed out.'));},timeoutMs);controller.signal.addEventListener('abort',()=>reject(fail('Chatbot search cancelled.')),{once:true});})]);}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);}
 }
 function checked(offer,offerId,offeringType){
  if(!offer||offer.contract_version!=='2.0-draft'||offer.offer_id!==offerId||!['product','service'].includes(offer.offering_type))throw fail('Catalogue lookup returned an invalid offer.');
  let source;try{source=new URL(offer.source?.url);}catch{throw fail('Catalogue source is missing.');}
  const at=Date.parse(offer.source?.retrieved_at);
  if(source.origin!==origin.origin||source.username||source.password||!Number.isFinite(at)||at>now()+300000||now()-at>7*86400000)throw fail('Catalogue source is unapproved or stale.');
  return !offeringType||offer.offering_type===offeringType?structuredClone(offer):null;
 }
 return {
  async search(input,{signal}={}){
   if(typeof input?.query!=='string'||!input.query.trim()||input.query.length>200||!['product','service'].includes(input.offering_type)||!Number.isInteger(input.page?.limit)||input.page.limit<1||input.page.limit>10||input.page.cursor)throw fail('Use a bounded first-page product or service search.',400);
   const constraints=input.constraints||[];
   if(!Array.isArray(constraints)||constraints.length>30||constraints.some(c=>!c||typeof c.name!=='string'||!c.name||c.name.length>100||typeof c.operator!=='string'||c.operator.length>32||c.value!==null&&!['string','number','boolean'].includes(typeof c.value)||typeof c.value==='string'&&c.value.length>2000||typeof c.value==='number'&&!Number.isFinite(c.value)))throw fail('Invalid search constraints.',400);
   return bounded(signal,async readSignal=>{
    // No session history, buyer account identity, credentials or write tools are passed.
    const context=input.context||{},destination=context.destination;
    const result=await findCandidates({query:input.query,offeringType:input.offering_type,context:{currency:/^[A-Z]{3}$/.test(context.currency||'')?context.currency:null,language:typeof context.language==='string'?context.language.slice(0,35):'en',destination:destination?{country:/^[A-Z]{2}$/.test(destination.country||'')?destination.country:null,area:typeof destination.area==='string'?destination.area.slice(0,200):null}:null},constraints:constraints.map(c=>({name:c.name,operator:c.operator,value:c.value,unit:typeof c.unit==='string'?c.unit.slice(0,80):null,required:c.required===true})),limit:input.page.limit,signal:readSignal});
    readSignal.throwIfAborted();
    if(!result||!Array.isArray(result.offerIds)||result.offerIds.length>50||result.offerIds.some(v=>!id(v))||result.hasMore!==undefined&&typeof result.hasMore!=='boolean')throw fail('Chatbot must return structured catalogue IDs, not a free-text answer.');
    const unique=[...new Set(result.offerIds)],offers=[];
    // Resolve bounded IDs through the trusted catalogue, never chatbot prices or URLs.
    for(const offerId of unique.slice(0,input.page.limit)){
     readSignal.throwIfAborted();
     let offer;try{offer=await catalogue.lookup({offer_id:offerId,variant_id:null},{signal:readSignal});}catch(error){if(error.status===404)continue;throw error;}
     const record=checked(offer,offerId,input.offering_type);if(record){record.unsupported_filters=[...new Set([...(record.unsupported_filters||[]),...constraints.map(c=>c.name)])];offers.push(record);}
    }
    return {contract_version:'2.0-draft',offers,coverage:{exhaustive:false,has_more:result.hasMore===true||unique.length>input.page.limit},unsupported_filters:[...new Set(constraints.map(c=>c.name))]};
   });
  },
  async lookup(input,{signal}={}){if(!id(input?.offer_id)||input.variant_id!=null&&!id(input.variant_id))throw fail('Valid offer and variant IDs required.',400);return bounded(signal,async s=>{const offer=checked(await catalogue.lookup({offer_id:input.offer_id,variant_id:input.variant_id||null},{signal:s}),input.offer_id);if(input.variant_id&&offer.product?.variant_id!==input.variant_id)throw fail('The selected product variant changed.');return offer;});},
  ...(typeof catalogue.policies==='function'?{async policies(input,options){return bounded(options?.signal,s=>catalogue.policies(input,{signal:s}));}}:{}),
  ...(typeof catalogue.knowledge==='function'?{async knowledge(input,options){return bounded(options?.signal,s=>catalogue.knowledge(input,{signal:s}));}}:{})
 };
}
