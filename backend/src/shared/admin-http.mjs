import {cookieValue,roleCookie} from '../role-access.mjs';
import {requestOrigin} from '../request-origin.mjs';
import {publicStorageError} from '../storage-errors.mjs';
import {adminClientAddress} from '../admin-http.mjs';
import {prometheusText} from '../monitoring.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
const paths=new Set(['/api/admin/readiness','/api/admin/monitoring','/api/admin/dashboard','/api/admin/configuration','/api/admin/session','/api/admin/login','/api/admin/logout','/api/admin/auth/challenge','/api/admin/auth/cancel','/api/admin/auth/enroll','/api/admin/auth/verify','/api/admin/security','/api/admin/reauth','/api/admin/activity','/api/admin/operators']);
export class SharedAdminHttp {
 constructor({auth,publicOrigin,configuration=null,workspace=null,readiness=null,monitoring=null}){Object.assign(this,{auth,publicOrigin,configuration,workspace,readiness,monitoring});}
 async handle(request,response,{json,body}){
  const url=new URL(request.url,'http://local'),path=url.pathname;if(!paths.has(path)||path==='/api/admin/dashboard'&&!this.workspace)return false;
  try{
   if(!['GET','POST'].includes(request.method))throw fail('Use GET or POST.',405);
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==requestOrigin(request,{publicOrigin:this.publicOrigin}))throw fail('Same-origin request required.',403);
   if(!requestOrigin(request,{publicOrigin:this.publicOrigin}).startsWith('https://'))throw fail('Use HTTPS for private administrator access.',403);
   if(request.method==='POST'&&!request.headers['content-type']?.startsWith('application/json'))throw fail('JSON required.',415);
   const token=cookieValue(request,'agentibe_admin_session'),challenge=cookieValue(request,'agentibe_admin_challenge'),auth=this.auth,address=adminClientAddress(request,{publicOrigin:this.publicOrigin});
   const secureCookie=(name,value,max)=>{const cookie=roleCookie(name,value,request,max);return cookie.includes('; Secure')?cookie:cookie+'; Secure';};
   const sessionCookie=value=>secureCookie('agentibe_admin_session',value,value?28800:0),challengeCookie=value=>secureCookie('agentibe_admin_challenge',value,value?300:0);
   if(path==='/api/admin/session'&&request.method==='GET'){json(response,200,{user:auth.publicUser(await auth.session(token)),configured:await auth.configured(),capabilities:{emailRecovery:false}});return true;}
   if(path==='/api/admin/login'&&request.method==='POST'){const result=await auth.login(await body(request,4096),address);json(response,200,{next:result.next},{'Set-Cookie':[challengeCookie(result.challengeToken),sessionCookie('')]});return true;}
   if(path==='/api/admin/auth/cancel'&&request.method==='POST'){await body(request,1024);await auth.cancel(challenge);json(response,200,{ok:true},{'Set-Cookie':challengeCookie('')});return true;}
   if(path==='/api/admin/auth/challenge'&&request.method==='GET'){json(response,200,await auth.enrollment(challenge));return true;}
   if(['/api/admin/auth/enroll','/api/admin/auth/verify'].includes(path)&&request.method==='POST'){
    const input=await body(request,1024),result=await auth.complete(challenge,input?.code,path.endsWith('/enroll')?'enroll':'verify');json(response,200,{user:result.user,recoveryUsed:result.recoveryUsed,...(result.recoveryCodes?{recoveryCodes:result.recoveryCodes}:{})},{'Set-Cookie':[sessionCookie(result.token),challengeCookie('')]});return true;
   }
   if(path==='/api/admin/logout'&&request.method==='POST'){await body(request,1024);await auth.logout(token);await auth.cancel(challenge);json(response,200,{ok:true},{'Set-Cookie':[sessionCookie(''),challengeCookie('')]});return true;}
   const user=await auth.session(token);if(!user)throw fail('Private admin sign-in required.',401);
   if(path==='/api/admin/readiness'){if(request.method!=='GET')throw fail('Use GET.',405);if(!this.readiness)throw fail('Readiness is unavailable.',503);json(response,200,await this.readiness(token));return true;}
   if(path==='/api/admin/monitoring'){if(request.method!=='GET')throw fail('Use GET.',405);if(!this.monitoring)throw fail('Monitoring is unavailable.',503);const metrics=await this.monitoring(token);if(url.searchParams.get('format')==='prometheus'){response.writeHead(200,{'Content-Type':'text/plain; version=0.0.4; charset=utf-8'});response.end(prometheusText(metrics));}else json(response,200,metrics);return true;}
    if(path==='/api/admin/dashboard'&&request.method==='GET'){json(response,200,await this.workspace(token,Object.fromEntries(url.searchParams)));return true;}
   if(path==='/api/admin/configuration'){if(!this.configuration)throw fail('Shared configuration is unavailable.',503);if(request.method==='GET'){json(response,200,await this.configuration.snapshot(token));return true;}const result=await this.configuration.apply(token,await body(request,65536));json(response,200,{result,configuration:await this.configuration.snapshot(token)});return true;}
   if(path==='/api/admin/security'&&request.method==='GET'){json(response,200,await auth.security(token));return true;}
   if(path==='/api/admin/operators'){
    if(request.method==='GET'){json(response,200,await auth.operators(token,{cursor:url.searchParams.get('cursor'),limit:25}));return true;}
    const input=await body(request,4096);if(input?.confirm!==true)throw fail('Confirm this operator change.');json(response,200,{result:await auth.changeOperator(token,input)});return true;
   }
   if(path==='/api/admin/reauth'&&request.method==='POST'){const input=await body(request,4096);await auth.stepUp(token,input?.password,input?.code);json(response,200,{verified:true});return true;}
   if(path==='/api/admin/activity'&&request.method==='POST'){await body(request,1024);await auth.store.transaction(async client=>{if(!await auth.session(token,{client,lock:true,touch:true}))throw fail('Admin session expired.',401);});json(response,200,{ok:true});return true;}
   if(path==='/api/admin/security'&&request.method==='POST'){
    const input=await body(request,4096);if(input?.confirm!==true)throw fail('Confirm the administrator security change.');
    if(input.action==='enroll'){const result=await auth.startEnrollment(token,input.password,input.code);json(response,200,{next:result.next},{'Set-Cookie':challengeCookie(result.challengeToken)});return true;}
    if(input.action==='change_password'){const result=await auth.changePassword(token,{currentPassword:input.password,password:input.newPassword,confirmPassword:input.confirmPassword,code:input.code});json(response,200,{result},{'Set-Cookie':sessionCookie('')});return true;}
    if(input.action==='recovery_codes'){json(response,200,await auth.rotateRecovery(token,input.password,input.code));return true;}
    if(input.action==='revoke_other_sessions'){json(response,200,{result:await auth.revokeOthers(token,input.password,input.code),security:await auth.security(token)});return true;}
    throw fail('This security action has not completed shared-runtime integration.',503);
   }
   throw fail('Use the supported administrator account method.',405);
  }catch(cause){const error=publicStorageError(cause);json(response,[400,401,403,404,405,409,413,415,428,429,503].includes(error.status)?error.status:400,{error:error.message,...(error.status===428?{reauthRequired:true}:{})},error.status===429?{'Retry-After':'900'}:{});}
  return true;
 }
}
