import {SharedConnectorBridge} from './connector-bridge.mjs';
import {SharedWebsiteResearch} from './website-research.mjs';
import {SharedNativePush} from './native-push.mjs';
import {SharedBuyerAssistant} from './buyer-assistant.mjs';
import {BuyerRecommendations} from '../buyer-recommendations.mjs';
import {RecommendationNotifier} from '../recommendation-notifier.mjs';
import {SharedInterests} from './interests.mjs';
import {handleInterest} from '../interest-http.mjs';
import {SharedCommissionRates} from './commission-rates.mjs';
import {SharedSupport} from './support.mjs';
import {SharedSupportHttp} from './support-http.mjs';
import {cookieValue} from '../role-access.mjs';
import {requestOrigin,requestClientAddress} from '../request-origin.mjs';
import {SharedConfiguration} from './configuration.mjs';
import {SharedGoogleLogin} from './google-login.mjs';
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
const supportedApis=new Set(['/api/buyer-recommendations','/api/buyer-favourites','/api/supplier-registration-terms','/api/auth/config','/api/buyer-session','/api/buyer-signup','/api/buyer-login','/api/buyer-logout','/api/buyer-history','/api/search','/api/handoff','/api/offer-details','/api/offer-image','/api/offer-question','/api/buyer-focus','/api/buyer-followup','/api/buyer-enquiries','/api/buyer-orders','/api/mobile-access','/api/runtime']);
/** Explicit shared composition root. Incomplete routes must never silently
 * fall back to another identity store, a process-local vault or a JSON ledger. */
export async function createSharedServices({store,keyRing,mailKeyRing=keyRing,publicOrigin,http,driverFactory,verifyAttribution=null,mailSender=null,mailEnabled=false,googleService=null,pushEnv=process.env,pushSend,pushKeyRing=keyRing,adminKeyRing=keyRing,configurationOptions={},googleFetch,adminWorkspaceEnabled=false,buyerAiOptions={},nativeProvider,nativeEnabled=process.env.AGENTIBE_NATIVE_PUSH_ENABLED==='true',websiteResearchOptions={}}){
 await requireSharedSchema(store);
 const administrators=new SharedAdminAuth({store,keyRing:adminKeyRing}),configuration=new SharedConfiguration({...configurationOptions,store,auth:administrators,outboundGate:mailEnabled});
 const accounts=new SharedAccounts({store}),drafts=new SharedOnboarding({store});
 const buyers=new SharedAuth({store,role:'buyer'}),suppliers=new SharedAuth({store,role:'supplier',onRegistered:async(user,{client})=>{
  await drafts.claim(user,{client});const profile=user.registration;
  await accounts.create({businessName:profile.companyName,website:profile.companyWebsite,country:profile.country,contactEmail:user.email},{id:user.id,accountId:user.id,role:'supplier'},{client});
 }});
 const credentials=new SharedCredentials({store,keyRing}),registry=new SharedRegistry({store,accounts,auth:suppliers,drafts,credentials,http,...(driverFactory?{driverFactory}:{}),verifyAttribution});
 const commerce=new SharedCommerce({registry}),enquiries=new SharedEnquiries({store,resolveOffer:commerce.resolveEnquiryOffer.bind(commerce)}),quotations=new SharedQuotations({store,runtime:commerce,keyRing});
 const accountMail=new SharedAccountMail({auth:suppliers,keyRing:mailKeyRing,publicOrigin,sender:mailSender||configuration.sender(),enabled:mailEnabled});
 const workspace=new SharedDashboard({store,accounts,drafts,auth:suppliers,enquiries,quotations,registry,credentials});
 const supplierHttp=new SharedSupplierHttp({auth:suppliers,drafts,enquiries,quotations,accountMail,accounts,workspace,clientAddress:request=>requestClientAddress(request,{publicOrigin})}),mobile=new SharedMobileAccess({store,buyers,suppliers});
 const google=googleService||new SharedGoogleLogin({store,configuration,auth:administrators,buyers,...(googleFetch?{fetchImpl:googleFetch}:{})});
 const push=new SharedPush({store,buyers,suppliers,keyRing:pushKeyRing,env:pushEnv,...(pushSend?{send:pushSend}:{})});
 const nativePush=new SharedNativePush({store,buyers,suppliers,keyRing:pushKeyRing,publicOrigin,enabled:nativeEnabled,...(nativeProvider?{provider:nativeProvider}:{})});
 const connectors=new SharedConnectorBridge({store,auth:suppliers,drafts,accounts,credentials,workspace,registry,publicOrigin});
 const websiteResearch=new SharedWebsiteResearch({store,auth:suppliers,drafts,publicOrigin,...websiteResearchOptions});
 const buyerAssistant=new SharedBuyerAssistant({store,buyers,commerce,publicOrigin,...buyerAiOptions});
 const recommendations=new BuyerRecommendations({auth:buyers,accounts,commerce,notifier:new RecommendationNotifier({auth:buyers,shared:push,sharedNative:nativePush})});
 const support=new SharedSupport({store,adminAuth:administrators,buyers,accounts}),commissionRates=new SharedCommissionRates({store,accounts,auth:administrators,support}),interests=new SharedInterests({store,support,keyRing:adminKeyRing,auth:administrators}),supportHttp=new SharedSupportHttp({support,buyers,publicOrigin,commissionRates,interests,adminEnabled:adminWorkspaceEnabled});
 if(adminWorkspaceEnabled)administrators.availableSections=['overview','suppliers','buyers','support','complaints','queries','audit','leads','rates','configuration','security'];
 const adminWorkspace=adminWorkspaceEnabled?async token=>{
  const user=await administrators.session(token);if(!user)throw Object.assign(Error('Private admin sign-in required.'),{status:401});if(!administrators.publicUser(user).permissions.includes('overview'))throw Object.assign(Error('Overview permission required.'),{status:403});
  const [users,cases]=await Promise.all([store.pool.query("SELECT role,count(*)::text AS n FROM agentibe_users GROUP BY role"),store.pool.query("SELECT count(*) FILTER(WHERE data->>'status' NOT IN('closed','resolved','cancelled'))::text AS open,count(*) FILTER(WHERE data->>'type'='complaint' AND data->>'status' NOT IN('closed','resolved','cancelled'))::text AS complaints FROM agentibe_shared_documents WHERE domain IN('supplier_support','buyer_support')")]);
  return {storage:'postgres',counts:{suppliers:users.rows.find(r=>r.role==='supplier')?.n||'0',buyers:users.rows.find(r=>r.role==='buyer')?.n||'0',openSupport:cases.rows[0].open,complaints:cases.rows[0].complaints},suppliers:[],buyers:[],support:[],supplierQueries:[],pilotReviews:[],reviews:[],reviewReplies:[],audit:[],finance:{totals:[],orders:[],payments:[],invoices:[]},paymentsEnabled:false,supportInbox:true,sharedDirectories:true,scope:'shared_operations_workspace',unavailableAreas:['API approvals','Commission and sale confirmation','Incoming email operations']};
 }:null;
 const adminHttp=new SharedAdminHttp({auth:administrators,publicOrigin,configuration,workspace:adminWorkspace});
 const boundary=async(request,response,{json,body})=>{
  if(await connectors.handle(request,response,{json,body}))return true;
  if(await websiteResearch.handle(request,response,{json,body}))return true;
  if(await nativePush.handle(request,response,{json,body}))return true;
  if(await buyerAssistant.handle(request,response,{json,body}))return true;
  if(await handleInterest(request,response,{service:async()=>interests,json,publicOrigin}))return true;
  if(await supportHttp.handle(request,response,{json,body}))return true;
  if(await adminHttp.handle(request,response,{json,body}))return true;
  if(await push.handle(request,response,{json,body}))return true;
  const path=new URL(request.url,'http://local').pathname;
  if(path==='/health/ready'){
   try{if(request.method!=='GET'){json(response,405,{error:'Use GET.'});return true;}const health=await requireSharedSchema(store);json(response,200,{status:'ready',storage:'postgres',schemaVersion:health.version,scope:'supported_shared_routes',productionReleaseApproved:false});}
   catch{json(response,503,{status:'unavailable'});}return true;
  }
  if(adminWorkspaceEnabled&&['/admin','/admin/login'].includes(path)){
   if(!requestOrigin(request,{publicOrigin}).startsWith('https://')){json(response,403,{error:'Use HTTPS for private administrator access.'});return true;}
   return false;
  }
  if(path==='/admin'||path.startsWith('/admin/')){json(response,503,{error:'Shared administration has not completed its release gate.',code:'shared_route_unavailable'});return true;}
  if(path.startsWith('/api/')&&!supportedApis.has(path)&&!(google.sharedState===true&&path.startsWith('/api/auth/google/'))){json(response,503,{error:'This endpoint has not completed shared-runtime integration. No legacy storage fallback was used.',code:'shared_route_unavailable'});return true;}
  return false;
 };
 return {connectors,websiteResearch,nativePush,buyerAssistant,recommendations,interests,commissionRates,support,supportHttp,adminWorkspace,configuration,google,administrators,adminHttp,push,store,accounts,drafts,buyers,suppliers,credentials,registry,commerce,enquiries,quotations,mobile,accountMail,supplierHttp,workspace,handlerOptions:{recommendationService:recommendations,roleClientAddress:request=>requestClientAddress(request,{publicOrigin}),...(adminWorkspaceEnabled?{adminAuthService:administrators}:{}),buyerService:buyers,accountService:accounts,commerceService:commerce,enquiryService:enquiries,quotationService:quotations,mobileAccessService:mobile,supplierHttpService:supplierHttp,googleService:google,sharedRuntimeBoundary:boundary,startEmailWorker:false}};
}
