import {cookieValue} from '../role-access.mjs';
import {requestOrigin} from '../request-origin.mjs';
import {publicStorageError} from '../storage-errors.mjs';
async function supportBody(request){
 const parts=[];let size=0;
 for await(const chunk of request){size+=Buffer.byteLength(chunk);if(size>16384)throw Object.assign(Error('Support requests must be no larger than 16 KB.'),{status:413});parts.push(Buffer.from(chunk));}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw Object.assign(Error('Send valid JSON.'),{status:400});}
}
export class SharedSupportHttp {
 constructor({support,buyers,publicOrigin,commissionRates=null,interests=null,adminEnabled=false}){Object.assign(this,{support,buyers,publicOrigin,commissionRates,interests,adminEnabled});}
 async handle(request,response,{json,body}){
  const url=new URL(request.url,'http://local'),path=url.pathname,admin=path.startsWith('/api/admin/');
  if(path!=='/api/buyer-support'&&!(this.adminEnabled&&['/api/admin/inbox','/api/admin/action','/api/admin/directory','/api/admin/commission-rates','/api/admin/interests'].includes(path)))return false;
  try{
   const origin=requestOrigin(request,{publicOrigin:this.publicOrigin}),deny=(message,status)=>{throw Object.assign(Error(message),{status});};
   if(!['GET','POST'].includes(request.method))deny('Use GET or POST.',405);
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==origin)deny('Same-origin request required.',403);
   if(admin&&!origin.startsWith('https://'))deny('Use HTTPS for private administrator access.',403);
   if(request.method==='POST'&&!request.headers['content-type']?.startsWith('application/json'))deny('JSON required.',415);
   if([...url.searchParams.keys()].some(key=>!['area','cursor','role','q','supplierId','supplierEmail','activity'].includes(key)))deny('Unsupported inbox option.',400);
   const options={cursor:url.searchParams.get('cursor')};
   if(admin){
    const token=cookieValue(request,'agentibe_admin_session');
    if(path==='/api/admin/interests'){if(!this.interests)deny('Interest inbox unavailable.',503);if(request.method==='GET')json(response,200,await this.interests.adminPage(token,options));else json(response,200,{result:await this.interests.adminAction(token,await supportBody(request))});}
    else if(path==='/api/admin/commission-rates'){if(!this.commissionRates)deny('Commission rate management is unavailable.',503);if(request.method==='GET')json(response,200,await this.commissionRates.snapshot(token,Object.fromEntries(url.searchParams)));else json(response,200,{result:await this.commissionRates.apply(token,await supportBody(request))});}
    else if(path==='/api/admin/directory'&&request.method==='GET')json(response,200,await this.support.directory(token,url.searchParams.get('role'),{...options,q:url.searchParams.get('q')||''}));
    else if(path==='/api/admin/inbox'&&request.method==='GET')json(response,200,await this.support.adminPage(token,url.searchParams.get('area'),{...options,...(url.searchParams.has('activity')?{activity:url.searchParams.get('activity')}:{})}));
    else if(path==='/api/admin/action'&&request.method==='POST'){const input=await supportBody(request);json(response,200,{result:this.operations?.handles(input)?await this.operations.action(token,input):await this.support.adminAction(token,input)});}
    else deny('Use the supported inbox method.',405);
   }else{
    const user=await this.buyers.session(cookieValue(request,'agentibe_buyer_session'));if(!user)deny('Buyer sign-in required.',401);
    if(request.method==='GET')json(response,200,await this.support.buyerPage(user,options));else json(response,200,{result:await this.support.buyerAction(user,await supportBody(request))});
   }
  }catch(cause){const known=publicStorageError(cause),error=known instanceof SyntaxError?Object.assign(Error('Send valid JSON.'),{status:400}):known.status?known:Object.assign(Error('Support is temporarily unavailable. Please retry.'),{status:503});json(response,[400,401,403,404,405,409,413,415,428,429,503].includes(error.status)?error.status:400,{error:error.message,...(error.status===428?{reauthRequired:true}:{})},error.status===429?{'Retry-After':'900'}:{});}
  return true;
 }
}
