import {createHash} from 'node:crypto';
import {SharedNotifications} from './notifications.mjs';
import {requestOrigin} from '../request-origin.mjs';
import {cookieValue,roleCookie} from '../role-access.mjs';
import {publicStorageError} from '../storage-errors.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const routes=new Set(['/api/supplier-notifications','/api/supplier-enquiries','/api/supplier-session','/api/supplier-login','/api/supplier-logout','/api/supplier-change-password']);
// Explicit opt-in bridge: no implicit SQLite/JSON fallback after a shared
// request fails. Supplier identity always comes from the supplier session.
export class SharedSupplierHttp {
 constructor({auth,drafts,enquiries,quotations}){
  if(auth?.role!=='supplier'||!drafts||!enquiries||!quotations)throw Error('Complete shared supplier dependencies required.');
  Object.assign(this,{auth,drafts,enquiries,quotations});this.notifications=new SharedNotifications(auth.store);
 }
 async ownedDraft(user){
  const draft=await this.drafts.readOwned(user.draft_token,user.id);
  if(!draft)throw fail('Supplier profile ownership is unavailable.',409);
  return draft;
 }
 async limit(userId, method){
  const key=createHash('sha256').update('supplier-http:v1:'+userId+':'+method).digest('hex'),max=method==='GET'?120:60;
  const row=(await this.auth.store.pool.query(`INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '1 minute') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 minute' ELSE agentibe_auth_limits.until_at END RETURNING count`,[key])).rows[0];
  if(row.count>max)throw fail('Supplier workspace request limit reached. Retry in one minute.',429);
 }
 async handle(request,response,{json,body}){
  const url=new URL(request.url,'http://local'),path=url.pathname;if(!routes.has(path))return false;
  try{
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request))throw fail('Same-origin request required.',403);
   const get=['/api/supplier-notifications','/api/supplier-enquiries','/api/supplier-session'].includes(path);
   if(request.method!=='POST'&&!(get&&request.method==='GET'))throw fail('Use the supported supplier account method.',405);
   if(path==='/api/supplier-session'&&request.method!=='GET')throw fail('Use GET.',405);
   if(request.method==='POST'&&!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON content type required.',415);
   const token=cookieValue(request,'agentibe_supplier_session'),user=await this.auth.session(token);
   if(path==='/api/supplier-session'){json(response,200,{user:this.auth.publicUser(user),enquiriesEndpoint:'/api/supplier-enquiries',notificationsEndpoint:'/api/supplier-notifications'});return true;}
   if(path==='/api/supplier-login'){
    const input=await body(request,4096),account=await this.auth.enter('login',input,null,request.socket?.remoteAddress||'local');
    json(response,200,{user:account.user},{'Set-Cookie':roleCookie('agentibe_supplier_session',account.token,request)});return true;
   }
   if(path==='/api/supplier-logout'){
    await body(request,4096);await this.auth.logout(token);json(response,200,{ok:true},{'Set-Cookie':roleCookie('agentibe_supplier_session','',request,0)});return true;
   }
   if(!user)throw fail('Supplier sign-in required.',401);
   await this.limit(user.id,request.method);
   const actor={id:user.id,accountId:user.id,role:'supplier'};
   if(path==='/api/supplier-change-password'){
    const input=await body(request,4096);
    if(input.newPassword!==input.confirmPassword)throw fail('New passwords must match.');
    const result=await this.auth.changePassword(user.id,input.currentPassword,input.newPassword);
    json(response,200,{result},{'Set-Cookie':roleCookie('agentibe_supplier_session','',request,0)});return true;
   }
   if(path==='/api/supplier-notifications'){
    if(request.method==='GET'){
     if([...url.searchParams.keys()].some(key=>!['cursor','limit'].includes(key)))throw fail('Unsupported notification page option.');
     const page=await this.notifications.page(user.id,{cursor:url.searchParams.get('cursor'),limit:url.searchParams.has('limit')?Number(url.searchParams.get('limit')):25});
     json(response,200,{notifications:page.items.map(row=>({id:row.id,title:row.data.title,detail:row.data.message,at:row.data.createdAt,read:row.data.read===true,...(row.data.websiteId?{websiteId:row.data.websiteId}:{})})),page:page.page});return true;
    }
    const input=await body(request,4096);if(input.action!=='notification_read')throw fail('Choose a notification action.');
    const row=await this.notifications.markRead(user.id,input.id);json(response,200,{result:{id:row.id,read:row.data.read}});return true;
   }
   const draft=await this.ownedDraft(user);
   if(request.method==='GET'){
    if([...url.searchParams.keys()].some(key=>!['cursor','websiteId','limit'].includes(key)))throw fail('Unsupported enquiry page option.');
    const websiteId=url.searchParams.get('websiteId')||null;
    if(websiteId&&!draft.websites.some(site=>site.id===websiteId))throw fail('Website does not belong to this supplier account.',403);
    const limit=url.searchParams.has('limit')?Number(url.searchParams.get('limit')):25;
    const page=await this.enquiries.page('supplier',user.id,{cursor:url.searchParams.get('cursor'),websiteId,limit});
    const quotations=await this.quotations.forSupplier(user.id,page.enquiries.map(row=>row.id),actor);
    json(response,200,{...page,quotations,scope:{websiteId,supplierOwned:true}});return true;
   }
   const input=await body(request,16384);let result;
   // Account/website identifiers supplied by the browser are never authority.
   if(input.action==='enquiry_reply')result=await this.enquiries.supplierReply(user.id,input,actor);
   else if(input.action==='quote_draft')result=await this.quotations.saveDraft(user.id,input,actor);
   else if(input.action==='quote_send')result=await this.quotations.send(user.id,input,actor);
   else if(input.action==='quote_withdraw')result=await this.quotations.withdraw(user.id,input,actor);
   else throw fail('Choose a supported enquiry or quotation action.');
   json(response,200,{result});
  }catch(cause){const error=publicStorageError(cause);json(response,[400,401,403,404,405,409,413,415,429,503].includes(error.status)?error.status:400,{error:error.message},error.status===429?{'Retry-After':'60'}:{});}
  return true;
 }
}
