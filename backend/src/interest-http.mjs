import {requestOrigin,requestClientAddress} from './request-origin.mjs';import {publicStorageError} from './storage-errors.mjs';
export async function handleInterest(request,response,{service,json,publicOrigin}){
 const path=new URL(request.url,'http://local').pathname;if(!['/api/interest','/api/interest/withdraw'].includes(path))return false;
 try{
  const deny=(message,status)=>{throw Object.assign(Error(message),{status});};if(request.method!=='POST')deny('Use POST.',405);if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request,{publicOrigin}))deny('Same-origin request required.',403);if(!request.headers['content-type']?.startsWith('application/json'))deny('JSON required.',415);
  const parts=[];let size=0;for await(const chunk of request){size+=Buffer.byteLength(chunk);if(size>16384)deny('Request exceeds 16 KB.',413);parts.push(Buffer.from(chunk));}let input;try{input=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{deny('Send valid JSON.',400);}if(!input||Array.isArray(input)||typeof input!=='object')deny('Send a request object.',400);
  if(path.endsWith('/withdraw')&&(!/^[a-f0-9]{64}$/.test(input.id||'')||! /^[a-f0-9]{64}$/.test(input.token||'')))deny('Invalid withdrawal reference.',400);
  const store=await service(),result=path.endsWith('/withdraw')?await store.withdraw(input):await store.submit(input,requestClientAddress(request,{publicOrigin}));json(response,200,result,{'Cache-Control':'no-store'});
 }catch(cause){const known=publicStorageError(cause),error=known.status?known:{status:503,message:'We could not save your request. Please retry.'};json(response,[400,403,404,405,409,413,415,429,503].includes(error.status)?error.status:503,{error:error.message},error.status===429?{'Retry-After':'900'}:{});}
 return true;
}
