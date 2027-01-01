import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export function paystackSettings(input,current={data:null,secret:{}}){
 if(!['test','live'].includes(input.mode))throw fail('Choose Paystack test or live mode.');
 const old=current.data||{},previous=current.secret||{},same=old.mode===input.mode;
 const secretKey=input.clearCredentials?'':String(input.secretKey||'').trim()||(same?previous.secretKey||'':'');
 const webhookSecret=input.clearCredentials?'':String(input.webhookSecret||'').trim()||(same?previous.webhookSecret||'':'');
 if(secretKey&&!new RegExp('^sk_'+input.mode+'_[A-Za-z0-9]{20,160}$').test(secretKey))throw fail('Enter a Paystack secret key matching the selected mode.');
 if(webhookSecret&&!/^whsec_[A-Za-z0-9_-]{16,200}$/.test(webhookSecret))throw fail('Enter the Paystack webhook signing secret beginning whsec_.');
 const changed=!same||secretKey!==previous.secretKey||webhookSecret!==previous.webhookSecret;
 return {data:{mode:input.mode,verification:changed?{status:'not_checked'}:old.verification||{status:'not_checked'},webhook:changed?{status:'not_received'}:old.webhook||{status:'not_received'}},secret:{secretKey,webhookSecret}};
}
export function publicPaystack(saved,origin='https://agentibe.com'){
 return {mode:saved.data?.mode||'test',revision:saved.row?.revision||0,secretStored:!!saved.secret?.secretKey,webhookSecretStored:!!saved.secret?.webhookSecret,verification:saved.data?.verification||{status:'not_checked'},webhook:saved.data?.webhook||{status:'not_received'},webhookUrl:new URL('/api/billing/paystack/webhook',origin).href,collectionEnabled:false,capability:'configuration_and_signed_webhook_receipt'};
}
export async function verifyPaystackKey(saved,{fetchImpl=fetch,clock=()=>Date.now()}={}){
 if(!saved.secret?.secretKey)throw fail('Save a Paystack secret key first.');
 try{
  const response=await fetchImpl('https://api.paystack.co/balance',{method:'GET',headers:{Authorization:'Bearer '+saved.secret.secretKey},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)return {status:'failed',checkedAt:new Date(clock()).toISOString(),summary:response.status===401?'Paystack rejected the API key.':'Paystack could not verify this key or its permissions.'};
  const data=await response.json();if(data.status!==true||!Array.isArray(data.data))throw Error('Unexpected provider response');
  return {status:'verified',checkedAt:new Date(clock()).toISOString(),summary:'API key accepted. No payment was created.'};
 }catch{return {status:'failed',checkedAt:new Date(clock()).toISOString(),summary:'The Paystack connection check could not complete. Retry or check server connectivity.'};}
}
export function paystackReceipt(raw,headers,saved,{now=Date.now()}={}){
 if(!Buffer.isBuffer(raw)||!raw.length||raw.length>65536)throw fail('Paystack webhook must be within 64 KB.',413);
 const modern=headers['paystack-signature'],legacy=headers['x-paystack-signature'];let valid=false;
 if(modern!==undefined){
  if(!saved.secret?.webhookSecret)throw fail('Save the Paystack webhook signing secret first.',503);
  if(typeof modern!=='string'||modern.length>2048)throw fail('Invalid Paystack webhook signature.',401);
  const parts=modern.split(',').map(p=>p.trim()),times=parts.filter(p=>p.startsWith('t='));
  if(times.length!==1||!/^t=\d{10}$/.test(times[0])||Math.abs(now/1000-Number(times[0].slice(2)))>300)throw fail('Invalid or expired Paystack webhook signature.',401);
  const expected=createHmac('sha512',saved.secret.webhookSecret).update(times[0].slice(2)+'.').update(raw).digest();
  valid=parts.some(p=>{const match=/^v1=whk_[A-Za-z0-9_-]+:([a-f0-9]{128})$/.exec(p);return !!match&&timingSafeEqual(expected,Buffer.from(match[1],'hex'));});
 }else{
  // Once a signing secret is configured, refuse the deprecated untimestamped path.
  if(saved.secret?.webhookSecret)throw fail('A timestamped Paystack-Signature header is required.',401);
  if(!saved.secret?.secretKey)throw fail('Paystack webhook is not configured.',503);
  valid=typeof legacy==='string'&&/^[a-f0-9]{128}$/.test(legacy)&&timingSafeEqual(createHmac('sha512',saved.secret.secretKey).update(raw).digest(),Buffer.from(legacy,'hex'));
 }
 if(!valid)throw fail('Invalid Paystack webhook signature.',401);
 let event;try{event=JSON.parse(raw.toString('utf8'));}catch{throw fail('Invalid Paystack event JSON.');}
 if(!event||typeof event.event!=='string'||!/^[-a-z_.]{1,80}$/.test(event.event)||!event.data||typeof event.data!=='object'||Array.isArray(event.data))throw fail('Invalid Paystack event.');
 if(event.data.domain&&event.data.domain!==saved.data?.mode)throw fail('Paystack webhook mode mismatch.');
 return {status:'signature_verified',eventType:event.event,receivedAt:new Date(now).toISOString(),payloadHash:createHash('sha256').update(raw).digest('hex'),processing:'configuration_receipt_only'};
}
export async function handlePaystackWebhook(request,response,{configuration,json}){
 if(new URL(request.url,'http://local').pathname!=='/api/billing/paystack/webhook')return false;
 try{
  if(request.method!=='POST')throw fail('Use POST.',405);
  if(!String(request.headers['content-type']||'').startsWith('application/json'))throw fail('JSON required.',415);
  const parts=[];let size=0;for await(const chunk of request){size+=chunk.length;if(size>65536)throw fail('Paystack webhook exceeds 64 KB.',413);parts.push(Buffer.from(chunk));}
  const saved=await configuration.read('paystack'),receipt=paystackReceipt(Buffer.concat(parts),request.headers,saved);
  await configuration.recordPaystackReceipt(receipt,saved.row?.revision||0);
  json(response,200,{received:true,processing:'configuration_receipt_only',paymentsApplied:false});
 }catch(error){json(response,error.status||503,{error:error.status?error.message:'Paystack receipt could not be saved. Retry delivery.'});}return true;
}
