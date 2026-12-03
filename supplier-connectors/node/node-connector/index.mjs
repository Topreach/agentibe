import {createHash,timingSafeEqual} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

export const VERSION='0.2.0';
export function readConnectorConfig(root=process.cwd(),env=process.env){let values={};try{for(const line of readFileSync(resolve(root,'.env.agentibe'),'utf8').split(/\r?\n/)){if(!line||line.startsWith('#'))continue;const match=/^(AGENTIBE_SITE_ID|AGENTIBE_API_KEY|AGENTIBE_WEBSITE)=([^\r\n]*)$/.exec(line);if(!match)throw Error('Invalid connector secret file');values[match[1]]=match[2];}}catch(e){if(e.code!=='ENOENT')throw Error('Cannot read connector secret file');}return {siteId:env.AGENTIBE_SITE_ID||values.AGENTIBE_SITE_ID,apiKey:env.AGENTIBE_API_KEY||values.AGENTIBE_API_KEY,website:env.AGENTIBE_WEBSITE||values.AGENTIBE_WEBSITE};}
const failure=(status,message)=>Object.assign(new Error(message),{status});
const equal=(a,b)=>timingSafeEqual(createHash('sha256').update(a).digest(),createHash('sha256').update(b).digest());
const json=(data,status=200)=>{if(Buffer.byteLength(JSON.stringify(data))>1_000_000){data={error:'Connector response exceeds limit'};status=503;}return Response.json(data,{status,headers:{'cache-control':'no-store','x-agentibe-plugin-version':VERSION}});};
function publicUrl(value,origin){let u;try{u=new URL(value);}catch{throw failure(503,'Invalid catalogue URL');}if(u.href.length>2048||u.protocol!=='https:'||u.username||u.password||(origin&&u.origin!==origin))throw failure(503,'Invalid catalogue URL');return u.href;}
function mapRecord(row,{siteId,origin,observedAt}){
 if(!row||typeof row.id!=='string'||!row.id||row.id.length>150||typeof row.title!=='string'||!row.title.trim()||row.title.length>300||!['product','service'].includes(row.type))throw failure(503,'Invalid catalogue record');
 const source=publicUrl(row.url,origin),currency=row.currency;
 if(!/^[A-Z]{3}$/.test(currency||''))throw failure(503,'Invalid catalogue currency');
 const model=row.pricingModel||'quote_based',amount=row.amount??null;
 if(!['fixed','starting_at','hourly','subscription','quote_based','unknown'].includes(model)||amount!==null&&(typeof amount!=='string'||!/^\d{1,12}(\.\d{1,4})?$/.test(amount))||['quote_based','unknown'].includes(model)&&amount!==null||!['quote_based','unknown'].includes(model)&&amount===null)throw failure(503,'Invalid catalogue price');
 const media=(row.media||[]).slice(0,12).map(m=>{if(!['image','video'].includes(m.type))throw failure(503,'Invalid media');return {type:m.type,url:publicUrl(m.url),...(m.previewUrl?{preview_url:publicUrl(m.previewUrl)}:{}),display_permission:m.displayApproved===true?'supplier_authorised':'not_granted'};});
 const unit=row.unit||(model==='hourly'?'per_hour':model==='subscription'?'unknown':row.type==='product'?'per_unit':'unknown');if(!['per_unit','per_visit','per_hour','per_project','per_month','per_km','per_night','custom','unknown'].includes(unit))throw failure(503,'Invalid price unit');
 if(row.specifications!==undefined&&(!row.specifications||typeof row.specifications!=='object'||Array.isArray(row.specifications)))throw failure(503,'Invalid specifications');const specifications={};let total=0;for(const [name,field]of Object.entries(row.specifications||{})){const wrapped=field!==null&&typeof field==='object',value=wrapped?field.value:field,unit=wrapped?field.unit||null:null;if(Object.keys(specifications).length>=100||name.length>80||['__proto__','constructor','prototype'].includes(name)||value!==null&&!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value)||typeof value==='string'&&value.length>4000||unit!==null&&(typeof unit!=='string'||unit.length>80))throw failure(503,'Invalid specification');total+=String(value).length;if(total>16000)throw failure(503,'Specifications exceed limit');specifications[name]={value,unit,status:value===null?'unknown':'supplier_claim',source_url:source};}
 const offer={contract_version:'2.0-draft',connection_id:siteId,supplier_id:siteId,offer_id:row.id,offering_type:row.type,title:row.title,description:String(row.description||'').slice(0,8000),specifications,pricing:{model,amount,currency,unit,additional_costs:'unknown'},source:{url:source,source_type:'feed_snapshot',retrieved_at:observedAt,observed_at:observedAt},media,actions:[{type:row.type==='product'?'checkout_handoff':'quote_request_handoff',url:source,requires_buyer_confirmation:true}],unsupported_filters:[],missing_fields:['shipping','tax','warranty',...(unit==='unknown'?['price_unit']:[])]};
 if(row.type==='product'){offer.product={product_id:row.id,variant_id:row.variantId||null};offer.availability={kind:'product',status:['in_stock','out_of_stock','preorder'].includes(row.stock)?row.stock:'unknown',reservation:'not_reserved'};}
 else{offer.service={service_mode:['remote','on_site','at_supplier','hybrid'].includes(row.serviceMode)?row.serviceMode:'unknown',duration_minutes:null,duration_status:'unknown',deliverables:(row.deliverables||[]).filter(v=>typeof v==='string').slice(0,20),service_area:{mode:'unknown'}};offer.availability={kind:'service',status:'request_required',slots:[]};}
 return offer;
}
export function createFileSource(file,{siteId,website}){
 const origin=new URL(publicUrl(website)).origin;
 async function load(){if((await stat(file)).size>2_000_000)throw failure(503,'Catalogue exceeds limit');const raw=await readFile(file);if(raw.length>2_000_000)throw failure(503,'Catalogue exceeds limit');const data=JSON.parse(raw.toString());if(!Array.isArray(data.offers)||data.offers.length>2000||!Number.isFinite(Date.parse(data.observedAt))||Date.now()-Date.parse(data.observedAt)>7*86400000||Date.parse(data.observedAt)>Date.now()+300000)throw failure(503,'Catalogue needs a current observation date');return {data,offers:data.offers.map(row=>mapRecord(row,{siteId,origin,observedAt:data.observedAt}))};}
 return {
  async search(input){const {offers}=await load();const words=input.query.toLowerCase().split(/\s+/).filter(Boolean);const found=offers.filter(o=>o.offering_type===input.offering_type&&words.every(w=>(o.title+' '+o.description).toLowerCase().includes(w)));const unsupported=(input.constraints||[]).map(c=>String(c.name||'requirement').slice(0,100));return {contract_version:'2.0-draft',offers:found.slice(0,input.page?.limit||10).map(o=>({...o,unsupported_filters:unsupported})),coverage:{has_more:found.length>(input.page?.limit||10)},unsupported_filters:unsupported};},
  async lookup(input){const {offers}=await load();const found=offers.find(o=>o.offer_id===input.offer_id&&(!input.variant_id||o.product?.variant_id===input.variant_id));if(!found)throw failure(404,'Offer not found');return found;},
  async policies(){const {data}=await load();const policies=(data.policies||[]);if(!Array.isArray(policies)||policies.length>30)throw failure(503,'Invalid policies');return {connection_id:siteId,policies:policies.map(p=>{if(typeof p.text!=='string'||p.text.length>20000)throw failure(503,'Invalid policy');return {type:p.type||'other',text:p.text,source:{url:publicUrl(p.url,origin),retrieved_at:data.observedAt}};})};},
  async knowledge(){const {data}=await load();const information=data.information||[];if(!Array.isArray(information)||information.length>40)throw failure(503,'Invalid company information');let total=0;const ids=new Set();return {contract_version:'2.0-draft',connection_id:siteId,information:information.map(i=>{if(!i||typeof i.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(i.id)||ids.has(i.id)||!['company','address','contact','opening_hours','buying_conditions','delivery','returns','payment','warranty','service_terms','faq','other'].includes(i.topic)||typeof i.label!=='string'||!i.label.trim()||i.label.length>120||typeof i.text!=='string'||!i.text.trim()||i.text.length>4000)throw failure(503,'Invalid company information');ids.add(i.id);total+=i.text.length;if(total>16000)throw failure(503,'Company information exceeds limit');return {id:i.id,topic:i.topic,label:i.label,text:i.text,source:{url:publicUrl(i.url,origin),retrieved_at:data.observedAt}};})};}
 };
}
async function body(request){if(!request.headers.get('content-type')?.startsWith('application/json'))throw failure(415,'JSON required');const reader=request.body?.getReader();if(!reader)throw failure(400,'JSON required');let size=0,parts=[];try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16000){await reader.cancel();throw failure(413,'Request too large');}parts.push(value);}}finally{reader.releaseLock();}try{return JSON.parse(Buffer.concat(parts).toString());}catch{throw failure(400,'Invalid JSON');}}
export function createAgentibeHandler({siteId=process.env.AGENTIBE_SITE_ID,apiKey=process.env.AGENTIBE_API_KEY,source,timeoutMs=3500}={}){
 if(!/^[a-zA-Z0-9:_-]{1,150}$/.test(siteId||'')||typeof apiKey!=='string'||apiKey.length<32||!source)throw Error('Connector needs a site ID, private key and source');
 if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>10000)throw Error('Invalid connector timeout');
 let active=0,windowUntil=Date.now()+60000,requests=0;
 async function handle(request){let timer;try{
  if(!equal(request.headers.get('authorization')||'','Bearer '+apiKey))return json({error:'Unauthorised'},401);
  if(request.headers.get('x-agentibe-connection-id')!==siteId)return json({error:'Connection identity mismatch'},403);
  if(Date.now()>=windowUntil){requests=0;windowUntil=Date.now()+60000;}if(++requests>120)return json({error:'Connector request limit reached'},429);
  const operation=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);
  const routes={search:['POST','search'],'offer-lookup':['POST','lookup'],policies:['GET','policies'],knowledge:['GET','knowledge']};
  if(operation==='health'&&request.method==='GET')return json({site_id:siteId,version:VERSION,protocol:'2.0-draft',capabilities:{search:!!source.search,lookup:!!source.lookup,policies:!!source.policies,knowledge:!!source.knowledge,verified_orders:false},status:'reachable_not_tested'});
  const route=routes[operation];if(!route)return json({error:'Unknown connector route'},404);if(request.method!==route[0])return json({error:'Method not allowed'},405);
  const task=async()=>{if(active>=8)throw failure(429,'Connector is busy');active++;try{const input=request.method==='POST'?await body(request):{};
   if(operation==='search'&&(input.contract_version!=='2.0-draft'||!['product','service'].includes(input.offering_type)||typeof input.query!=='string'||!input.query.trim()||input.query.length>200||input.constraints!==undefined&&(!Array.isArray(input.constraints)||input.constraints.length>30)||input.page?.cursor||input.page?.limit!==undefined&&(!Number.isInteger(input.page.limit)||input.page.limit<1||input.page.limit>10)))throw failure(400,'Invalid search request');
   if(operation==='offer-lookup'&&(typeof input.offer_id!=='string'||!input.offer_id||input.offer_id.length>150))throw failure(400,'Invalid offer ID');
   if(typeof source[route[1]]!=='function')throw failure(501,'Capability unavailable');return await source[route[1]](input);}finally{active--;}
  };
  const result=await Promise.race([task(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(failure(504,'Catalogue timeout')),timeoutMs);})]);return json({...result,connector:{version:VERSION,protocol:'2.0-draft'}});
 }catch(error){return json({error:error.status?error.message:'Catalogue unavailable'},error.status||503);}finally{clearTimeout(timer);}}
 return {GET:handle,POST:handle,handle};
}

