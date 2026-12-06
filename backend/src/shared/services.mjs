import {SharedAdminAuth} from './admin-auth.mjs';
import {SharedAdminHttp} from './admin-http.mjs';
import {SharedPush} from './push.mjs';
import {SharedDashboard} from './dashboard.mjs';
import {requireSharedSchema} from './schema.mjs';
import {SharedAuth} from './auth.mjs';
import {SharedAccounts} from './accounts.mjs';
import {SharedOnboarding} from './onboarding.mjs';
import {SharedCredentials} from './credentials.mjs';
import {SharedRegistry} from './registry.mjs';
import {SharedCommerce} from './commerce.mjs';
import {SharedEnquiries} from './enquiries.mjs';
import {SharedQuotations} from './quotations.mjs';
import {SharedMobileAccess} from './mobile-access.mjs';
import {SharedAccountMail} from './account-mail.mjs';
import {SharedSupplierHttp} from './supplier-http.mjs';
const supportedApis=new Set(['/api/supplier-registration-terms','/api/auth/config','/api/buyer-session','/api/buyer-signup','/api/buyer-login','/api/buyer-logout','/api/buyer-history','/api/search','/api/handoff','/api/offer-details','/api/offer-image','/api/offer-question','/api/buyer-focus','/api/buyer-followup','/api/buyer-enquiries','/api/buyer-orders','/api/mobile-access','/api/runtime']);
/** Explicit shared composition root. Incomplete routes must never silently
 * fall back to another identity store, a process-local vault or a JSON ledger. */
export async function createSharedServices({store,keyRing,mailKeyRing=keyRing,publicOrigin,http,driverFactory,verifyAttribution=null,mailSender=null,mailEnabled=false,googleService=null,pushEnv=process.env,pushSend,pushKeyRing=keyRing,adminKeyRing=keyRing}){
 await requireSharedSchema(store);
 const accounts=new SharedAccounts({store}),drafts=new SharedOnboarding({store});
 const buyers=new SharedAuth({store,role:'buyer'}),suppliers=new SharedAuth({store,role:'supplier',onRegistered:async(user,{client})=>{
  await drafts.claim(user,{client});const profile=user.registration;
  await accounts.create({businessName:profile.companyName,website:profile.companyWebsite,country:profile.country,contactEmail:user.email},{id:user.id,accountId:user.id,role:'supplier'},{client});
 }});
 const credentials=new SharedCredentials({store,keyRing}),registry=new SharedRegistry({store,accounts,auth:suppliers,drafts,credentials,http,...(driverFactory?{driverFactory}:{}),verifyAttribution});
 const commerce=new SharedCommerce({registry}),enquiries=new SharedEnquiries({store,resolveOffer:commerce.resolveEnquiryOffer.bind(commerce)}),quotations=new SharedQuotations({store,runtime:commerce,keyRing});
 const accountMail=new SharedAccountMail({auth:suppliers,keyRing:mailKeyRing,publicOrigin,sender:mailSender,enabled:mailEnabled});
 const workspace=new SharedDashboard({store,accounts,drafts,auth:suppliers,enquiries,quotations,registry,credentials});
 const supplierHttp=new SharedSupplierHttp({auth:suppliers,drafts,enquiries,quotations,accountMail,accounts,workspace}),mobile=new SharedMobileAccess({store,buyers,suppliers});
 const google=googleService||{config:async()=>({configured:false}),begin:async()=>{throw Error('Google sign-in is not configured.');},complete:async()=>{throw Error('Google sign-in is not configured.');}};
 const push=new SharedPush({store,buyers,suppliers,keyRing:pushKeyRing,env:pushEnv,...(pushSend?{send:pushSend}:{})});
 const administrators=new SharedAdminAuth({store,keyRing:adminKeyRing}),adminHttp=new SharedAdminHttp({auth:administrators,publicOrigin});
 const boundary=async(request,response,{json,body})=>{
  if(await adminHttp.handle(request,response,{json,body}))return true;
  if(await push.handle(request,response,{json,body}))return true;
  const path=new URL(request.url,'http://local').pathname;
  if(path==='/health/ready'){
   try{if(request.method!=='GET'){json(response,405,{error:'Use GET.'});return true;}const health=await requireSharedSchema(store);json(response,200,{status:'ready',storage:'postgres',schemaVersion:health.version,scope:'supported_shared_routes',productionReleaseApproved:false});}
   catch{json(response,503,{status:'unavailable'});}return true;
  }
  if(path==='/admin'||path.startsWith('/admin/')){json(response,503,{error:'Shared administration has not completed its release gate.',code:'shared_route_unavailable'});return true;}
  if(path.startsWith('/api/')&&!supportedApis.has(path)&&!(googleService?.sharedState===true&&path.startsWith('/api/auth/google/'))){json(response,503,{error:'This endpoint has not completed shared-runtime integration. No legacy storage fallback was used.',code:'shared_route_unavailable'});return true;}
  return false;
 };
 return {administrators,adminHttp,push,store,accounts,drafts,buyers,suppliers,credentials,registry,commerce,enquiries,quotations,mobile,accountMail,supplierHttp,workspace,handlerOptions:{buyerService:buyers,accountService:accounts,commerceService:commerce,enquiryService:enquiries,quotationService:quotations,mobileAccessService:mobile,supplierHttpService:supplierHttp,googleService:google,sharedRuntimeBoundary:boundary,startEmailWorker:false}};
}
