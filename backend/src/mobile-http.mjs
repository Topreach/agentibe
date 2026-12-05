import {isStorageFailure} from './storage-errors.mjs';
import {adminClientAddress} from './admin-http.mjs';
import {requestOrigin} from './request-origin.mjs';
import {cookieValue,roleCookie} from './role-access.mjs';
export async function handleMobileAccess(request,response,{service,json,body}){
 const url=new URL(request.url,'http://local');if(url.pathname!=='/api/mobile-access')return false;
 const origin=requestOrigin(request);
 if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==origin){json(response,403,{error:'Same-origin request required.'});return true;}
 try{
  if(request.method==='GET'){json(response,200,await service.inspect(url.searchParams.get('code')));return true;}
  if(request.method!=='POST'){json(response,405,{error:'Use GET or POST.'});return true;}
  if(!request.headers['content-type']?.startsWith('application/json')){json(response,415,{error:'JSON required.'});return true;}
  const input=await body(request,4096);
  if(input.action==='start'){const flow=await service.start(input.role,adminClientAddress(request));json(response,200,{...flow,authorizationUrl:origin+'/mobile/authorize#code='+flow.code});}
  else if(input.action==='approve'){json(response,200,await service.approve(input.code,input.role,cookieValue(request,'agentibe_'+input.role+'_session')));}
  else if(input.action==='cancel'){json(response,200,await service.cancel(input));}
  else if(input.action==='exchange'){const result=await service.exchange(input);if(result.pending)json(response,202,result);else{if(input.role==='buyer')await service.buyers.claimGuest(cookieValue(request,'agentibe_buyer_guest'),result.user.id);json(response,200,{user:result.user},{'Set-Cookie':roleCookie('agentibe_'+input.role+'_session',result.token,request)});}}
  else throw Error('Choose a device sign-in action.');
 }catch(error){const infrastructure=isStorageFailure(error);json(response,infrastructure?503:error.status||400,{error:infrastructure?'Device sign-in is temporarily unavailable. Please retry.':error.message});}return true;
}
