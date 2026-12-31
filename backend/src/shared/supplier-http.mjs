import {requestLanguage} from '../account-language.mjs';
import {randomBytes} from 'node:crypto';
import {validateSupplierRegistration} from '../supplier-registration.mjs';
import {websiteIdentity} from '../website-identity.mjs';
import {createHash} from 'node:crypto';
import {SharedNotifications} from './notifications.mjs';
import {requestOrigin,secureRequest,requestClientAddress} from '../request-origin.mjs';
import {cookieValue,roleCookie} from '../role-access.mjs';
import {publicStorageError} from '../storage-errors.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const routes=new Set(['/api/supplier-two-factor','/api/supplier-security','/api/supplier-setup','/api/supplier-dashboard','/api/supplier-finance','/api/supplier-forgot-password','/api/supplier-reset-password','/api/supplier-email-verification','/api/supplier-signup','/api/supplier-draft','/api/supplier-notifications','/api/supplier-enquiries','/api/supplier-session','/api/supplier-login','/api/supplier-logout','/api/supplier-change-password']);
// Explicit opt-in bridge: no implicit SQLite/JSON fallback after a shared
// request fails. Supplier identity always comes from the supplier session.
export class SharedSupplierHttp {
 constructor({auth,drafts,enquiries,quotations,accountMail=null,secondFactor=null,accounts=null,workspace=null,clientAddress=requestClientAddress}){
  if(auth?.role!=='supplier'||!drafts||!enquiries||!quotations)throw Error('Complete shared supplier dependencies required.');
  Object.assign(this,{auth,drafts,enquiries,quotations,accountMail,secondFactor,accounts,workspace,clientAddress});this.notifications=new SharedNotifications(auth.store);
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
   if(['/api/supplier-security','/api/supplier-two-factor'].includes(path)&&!secureRequest(request)&&!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket?.remoteAddress))throw fail('Use HTTPS to manage or verify supplier security.',403);
   const get=['/api/supplier-two-factor','/api/supplier-security','/api/supplier-dashboard','/api/supplier-finance','/api/supplier-email-verification','/api/supplier-draft','/api/supplier-notifications','/api/supplier-enquiries','/api/supplier-session'].includes(path);
   if(request.method!=='POST'&&!(get&&request.method==='GET'))throw fail('Use the supported supplier account method.',405);
   if(path==='/api/supplier-session'&&request.method!=='GET')throw fail('Use GET.',405);
   if(request.method==='POST'&&!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON content type required.',415);
   const token=cookieValue(request,'agentibe_supplier_session'),user=await this.auth.session(token);
   if(path==='/api/supplier-two-factor'){
    if(!this.secondFactor)throw fail('Supplier two-factor authentication is unavailable.',503);const challenge=cookieValue(request,'agentibe_supplier_mfa');
    if(request.method==='GET'){json(response,200,await this.secondFactor.inspect(challenge));return true;}
    const input=await body(request,4096),action=input.action||'verify';
    if(action==='cancel'){await this.secondFactor.cancel(challenge);json(response,200,{cancelled:true},{'Set-Cookie':roleCookie('agentibe_supplier_mfa','',request,0)});return true;}
    if(action==='resend'){json(response,200,await this.secondFactor.resend(challenge,this.clientAddress(request)));return true;}
    if(action!=='verify')throw fail('Choose a verification action.');const account=await this.secondFactor.complete(challenge,input.code,this.clientAddress(request));
    json(response,200,{user:account.user,recoveryUsed:account.recoveryUsed},{'Set-Cookie':[roleCookie('agentibe_supplier_session',account.token,request),roleCookie('agentibe_supplier_mfa','',request,0)]});return true;
   }
   if(path==='/api/supplier-security'){
    if(!user)throw fail('Supplier sign-in required.',401);if(!this.secondFactor)throw fail('Supplier security settings are unavailable.',503);await this.limit(user.id,request.method);
    if(request.method==='GET'){json(response,200,await this.secondFactor.status(user));return true;}
    const input=await body(request,4096);let result;
    if(input.action==='begin')result=await this.secondFactor.begin(user,token,input,this.clientAddress(request));
    else if(input.action==='begin_manage')result=await this.secondFactor.beginManage(user,token,input,this.clientAddress(request));
    else if(input.action==='enable')result=await this.secondFactor.enable(user,token,input,this.clientAddress(request));
    else result=await this.secondFactor.manage(user,token,input,this.clientAddress(request));
    const {token:nextToken,...view}=result;json(response,200,view,nextToken?{'Set-Cookie':roleCookie('agentibe_supplier_session',nextToken,request)}:{});return true;
   }
   if(path==='/api/supplier-forgot-password'){
    if(!this.accountMail)throw fail('Account email delivery is not configured.',503);
    json(response,200,await this.accountMail.requestReset(await body(request,4096),this.clientAddress(request),requestLanguage(request)));return true;
   }
   if(path==='/api/supplier-reset-password'){
    const result=await this.auth.resetPassword(await body(request,4096),this.clientAddress(request));
    json(response,200,{...result,message:'Your password was reset. Sign in with your new password.'},{'Set-Cookie':roleCookie('agentibe_supplier_session','',request,0)});return true;
   }
   if(path==='/api/supplier-email-verification'){
    if(!this.accountMail)throw fail('Company email verification is not configured.',503);
    if(request.method==='GET'){if(!user)throw fail('Supplier sign-in required.',401);json(response,200,await this.accountMail.verificationStatus(user.id));return true;}
    const input=await body(request,4096);if(input.action==='verify'){await this.limit('verify-address:'+String(this.clientAddress(request)),'POST');json(response,200,await this.accountMail.verify(input));return true;}
    if(input.action!=='request')throw fail('Choose a company-email verification action.');if(!user)throw fail('Supplier sign-in required.',401);
    json(response,200,await this.accountMail.requestVerification(user.id,this.clientAddress(request),requestLanguage(request)));return true;
   }
   if(path==='/api/supplier-draft'){
    let draftToken=user?.draft_token||cookieValue(request,'agentibe_supplier_draft');
    if(draftToken&&!/^[a-f0-9]{64}$/.test(draftToken))throw fail('Invalid draft session.');
    if(!user&&draftToken&&await this.auth.claimed(draftToken))throw fail('Sign in to resume this registered supplier account.',401);
    if(request.method==='GET'){json(response,200,{draft:user?await this.drafts.readOwned(draftToken,user.id):draftToken?await this.drafts.read(draftToken):null});return true;}
    draftToken=draftToken||randomBytes(32).toString('hex');
    await this.limit(user?.id||'draft-address:'+String(this.clientAddress(request)),'POST');
    const input=await body(request,16384);
    if(!input||Array.isArray(input)||typeof input!=='object')throw fail('A supplier draft object is required.');
    if(!Array.isArray(input.websites)||input.websites.some(site=>!site||typeof site!=='object'))throw fail('Choose valid website drafts.');
    if(input.websites?.some(site=>site.configurationDraft||['api_configuration','connection_prepared'].includes(site.progress)))throw fail('Use the authorised website connection setup to change API configuration.',409);
    if(user){const current=await this.drafts.readOwned(draftToken,user.id);if(!current)throw fail('Supplier profile ownership changed.',409);if(input.websites?.some(site=>{const old=current.websites.find(value=>value.id===site.id);return old&&site.productSystem!==old.productSystem||!old&&site.productSystem&&site.productSystem!=='unknown';}))throw fail('Use this website’s offering declaration to confirm its platform.',409);}
    const draft=await this.drafts.save(draftToken,input,user?{ownerId:user.id}:{unclaimedOnly:true});
    json(response,200,{draft},user?{}:{'Set-Cookie':roleCookie('agentibe_supplier_draft',draftToken,request,2592000)});return true;
   }
   if(path==='/api/supplier-signup'){
    if(user)throw fail('Sign out before registering another supplier account.',409);
    if(typeof this.auth.onRegistered!=='function')throw fail('Atomic supplier registration is not configured.',503);
    const input=await body(request,16384),profile=validateSupplierRegistration(input);
    let draftToken=cookieValue(request,'agentibe_supplier_draft')||randomBytes(32).toString('hex');
    if(!/^[a-f0-9]{64}$/.test(draftToken))throw fail('Invalid draft session.');
    if(await this.auth.claimed(draftToken))throw fail('Sign in to resume this registered supplier account.',409);
    const previous=await this.drafts.read(draftToken),websites=(previous?.websites||[]).map(({id,url,productSystem,progress})=>({id,url,productSystem,progress}));
    if(!previous?.websites.some(site=>site.websiteKey===websiteIdentity(profile.companyWebsite).key)){
     if(websites.length>=3)throw fail('Resume your existing websites before adding another.');
     websites.push({id:'website-'+randomBytes(8).toString('hex'),url:profile.companyWebsite,productSystem:'unknown',progress:'profile'});
    }
    await this.drafts.save(draftToken,{business:{...(previous?.business||{}),name:profile.companyName,supplierCountry:profile.country},websites,expectedRevision:previous?.revision||0},{unclaimedOnly:true});
    const account=await this.auth.enter('signup',{email:input.email,password:input.password},draftToken,this.clientAddress(request),[profile.companyWebsite],input);
    let verification={queued:false,status:'not_configured'};if(this.accountMail?.enabled){try{verification=await this.accountMail.requestVerification(account.user.id,this.clientAddress(request),requestLanguage(request));}catch{verification={queued:false,status:'unavailable',message:'Account created. Request email verification from your dashboard after email setup.'};}}
    json(response,200,{user:account.user,verification},{'Set-Cookie':[roleCookie('agentibe_supplier_session',account.token,request),roleCookie('agentibe_supplier_draft','',request,0)]});return true;
   }
   if(path==='/api/supplier-session'){json(response,200,{user:this.auth.publicUser(user),enquiriesEndpoint:'/api/supplier-enquiries',notificationsEndpoint:'/api/supplier-notifications'});return true;}
   if(path==='/api/supplier-login'){
    const input=await body(request,4096),account=await this.auth.enter('login',{email:input.email,password:input.password},null,this.clientAddress(request));
    if(account.requiresTwoFactor){if(input.supportsTwoFactor!==true){await this.secondFactor.cancel(account.challengeToken);throw fail('Two-factor authentication is enabled. Refresh Agentibe or update your app to complete secure sign-in.',428);}if(token)await this.auth.logout(token);json(response,200,{requiresTwoFactor:true,method:account.method,emailQueued:account.emailQueued,expiresIn:account.expiresIn},{'Set-Cookie':[roleCookie('agentibe_supplier_mfa',account.challengeToken,request,300),roleCookie('agentibe_supplier_session','',request,0)]});return true;}
    if(this.secondFactor)await this.secondFactor.cancel(cookieValue(request,'agentibe_supplier_mfa'));
    json(response,200,{user:account.user},{'Set-Cookie':[roleCookie('agentibe_supplier_session',account.token,request),roleCookie('agentibe_supplier_mfa','',request,0)]});return true;
   }
   if(path==='/api/supplier-logout'){
    await body(request,4096);await this.auth.logout(token);if(this.secondFactor)await this.secondFactor.cancel(cookieValue(request,'agentibe_supplier_mfa'));json(response,200,{ok:true},{'Set-Cookie':[roleCookie('agentibe_supplier_session','',request,0),roleCookie('agentibe_supplier_mfa','',request,0)]});return true;
   }
   if(!user)throw fail('Supplier sign-in required.',401);
   await this.limit(user.id,request.method);
   const actor={id:user.id,accountId:user.id,role:'supplier'};
   if(path==='/api/supplier-setup'){if(!this.workspace)throw fail('Shared website setup is unavailable.',503);json(response,200,await this.workspace.websiteSetup.prepare(user,await body(request,16384)));return true;}
   if(path==='/api/supplier-change-password'){
    const input=await body(request,4096);
    if(input.newPassword!==input.confirmPassword)throw fail('New passwords must match.');
    const result=await this.auth.changePassword(user.id,input.currentPassword,input.newPassword);
    json(response,200,{result},{'Set-Cookie':roleCookie('agentibe_supplier_session','',request,0)});return true;
   }
   if(path==='/api/supplier-dashboard'){
    if(!this.workspace)throw fail('Shared supplier dashboard is not configured.',503);
    if(request.method==='GET'){json(response,200,await this.workspace.view(user,url.searchParams,token));return true;}
    const input=await body(request,16384);if(!input||Array.isArray(input)||typeof input!=='object')throw fail('A dashboard action object is required.');
    if(input.action==='delete_account')throw fail('Account deletion requires email confirmation. Open /supplier/delete-account to request your one-time link.',409);
    if(input.action==='password_change'){
     if(input.newPassword!==input.confirmPassword)throw fail('New passwords must match.');
     const result=await this.auth.changePassword(user.id,input.currentPassword,input.newPassword);
     json(response,200,{result},{'Set-Cookie':roleCookie('agentibe_supplier_session','',request,0)});return true;
    }
    if(['credential_save','credential_revoke'].includes(input.action)&&!secureRequest(request)&&!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket?.remoteAddress))throw fail('Use HTTPS to manage API credentials.',403);
    json(response,200,{result:await this.workspace.act(user,input)});return true;
   }
   if(path==='/api/supplier-finance'){
    if(!this.accounts)throw fail('Shared supplier finance is not configured.',503);
    if(request.method!=='GET')throw fail('Use GET for financial records.',405);
    if([...url.searchParams.keys()].some(key=>!['collection','cursor','limit','websiteId'].includes(key)))throw fail('Unsupported finance page option.');
    const collection=url.searchParams.get('collection')||'orders';if(!['orders','commissionLedger','commissionPayments','supplierInvoices','reviews'].includes(collection))throw fail('Choose a supplier financial collection.');
    const draft=await this.ownedDraft(user),websiteId=url.searchParams.get('websiteId')||null;
    if(websiteId&&!draft.websites.some(site=>site.id===websiteId))throw fail('Website does not belong to this supplier account.',403);
    const companyWide=collection==='supplierInvoices',scopeId=companyWide?null:websiteId;
    const page=await this.accounts.page(user.id,collection,actor,{cursor:url.searchParams.get('cursor'),limit:url.searchParams.has('limit')?Number(url.searchParams.get('limit')):25,websiteId:scopeId});
    const summary=await this.accounts.summary(user.id,actor,{websiteId:scopeId}),commissionPolicy=await this.accounts.commissionPolicy(user.id,scopeId);
    json(response,200,{collection,...page,summary,commissionPolicy,scope:{websiteId:scopeId,companyWide:companyWide||!scopeId}});return true;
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
   const input=await body(request,16384);if(this.workspace){json(response,200,{result:await this.workspace.act(user,input)});return true;}let result;
   // Account/website identifiers supplied by the browser are never authority.
   if(input.action==='enquiry_reply')result=await this.enquiries.supplierReply(user.id,input,actor);
   else if(input.action==='quote_draft')result=await this.quotations.saveDraft(user.id,input,actor);
   else if(input.action==='quote_send')result=await this.quotations.send(user.id,input,actor);
   else if(input.action==='quote_withdraw')result=await this.quotations.withdraw(user.id,input,actor);
   else throw fail('Choose a supported enquiry or quotation action.');
   json(response,200,{result});
  }catch(cause){const error=publicStorageError(cause);json(response,[400,401,403,404,405,409,413,415,428,429,503,504].includes(error.status)?error.status:400,{error:error.message},error.status===429?{'Retry-After':'60'}:{});}
  return true;
 }
}
