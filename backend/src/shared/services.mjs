import {handlePaystackWebhook} from '../paystack-settings.mjs';
import {SharedAccountLanguage} from './account-language.mjs';
import {requestLanguage} from '../account-language.mjs';
import {SharedSupplierMfa} from './supplier-mfa.mjs';
import {publicPrivacy} from '../privacy-policy.mjs';
import {SharedAccountDeletion} from './account-deletion.mjs';
import {SharedExtensionDevices} from './extension-devices.mjs';
import {SharedSupplierMedia} from './supplier-media.mjs';
import {SharedAdminMail} from './admin-mail.mjs';
import {SharedSupplierResearch} from './supplier-research.mjs';
import {SharedStripeWebhook} from './stripe-webhook.mjs';
import {SharedBilling} from './billing.mjs';
import {SharedBillingHttp} from './billing-http.mjs';
import {sharedStripeProvider} from './stripe-provider.mjs';
import {SharedAdminOperations} from './admin-operations.mjs';
import {SharedSupplierLifecycle} from './supplier-lifecycle.mjs';
import {SharedMerchant} from './merchant.mjs';
import {SharedMerchantHttp} from './merchant-http.mjs';
import {SharedConnectorBridge} from './connector-bridge.mjs';
import {SharedWebsiteResearch} from './website-research.mjs';
import {SharedNativePush} from './native-push.mjs';
import {SharedBuyerAssistant} from './buyer-assistant.mjs';
import {SharedAiTelemetry} from './ai-telemetry.mjs';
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
import {SharedSupplierCatalog} from './supplier-catalog.mjs';
import {SupplierWebhookService,SupplierWebhookHttp} from '../supplier-webhook.mjs';
import {SupplierNotifier} from '../supplier-notify.mjs';
import {SiteChatService,SiteChatHttp} from '../website-chat.mjs';
const supportedApis=new Set(['/api/buyer-recommendations','/api/buyer-favourites','/api/supplier-registration-terms','/api/auth/config','/api/buyer-session','/api/buyer-signup','/api/buyer-login','/api/buyer-logout','/api/buyer-history','/api/search','/api/handoff','/api/offer-details','/api/offer-image','/api/offer-question','/api/buyer-focus','/api/buyer-followup','/api/buyer-enquiries','/api/buyer-orders','/api/mobile-access','/api/runtime']);
/** Explicit shared composition root. Incomplete routes must never silently
 * fall back to another identity store, a process-local vault or a JSON ledger. */
export async function createSharedServices({store,keyRing,mailKeyRing=keyRing,publicOrigin,http,driverFactory,verifyAttribution=null,mailSender=null,mailEnabled=false,googleService=null,pushEnv=process.env,pushSend,pushKeyRing=keyRing,adminKeyRing=keyRing,configurationOptions={},googleFetch,adminWorkspaceEnabled=false,buyerAiOptions={},nativeProvider,nativeEnabled=process.env.AGENTIBE_NATIVE_PUSH_ENABLED==='true',websiteResearchOptions={},billingProviders={},billingEnabled=false,billingProviderId=null,stripeOptions=null,stripeWebhookSecret=null,requireWorkerHeartbeat=false,supplierResearchOptions={},inboundMailEnabled=false,supplierImageOptions={}}){
 await requireSharedSchema(store);
 const administrators=new SharedAdminAuth({store,keyRing:adminKeyRing}),configuration=new SharedConfiguration({...configurationOptions,store,auth:administrators,publicOrigin,outboundGate:mailEnabled,inboundGate:inboundMailEnabled});
 const accounts=new SharedAccounts({store}),drafts=new SharedOnboarding({store});
 const buyers=new SharedAuth({store,role:'buyer'}),suppliers=new SharedAuth({store,role:'supplier',onRegistered:async(user,{client})=>{
  await drafts.claim(user,{client});const profile=user.registration;
  await accounts.create({businessName:profile.companyName,website:profile.companyWebsite,country:profile.country,contactEmail:user.email},{id:user.id,accountId:user.id,role:'supplier'},{client});
 }});
 const lifecycle=new SharedSupplierLifecycle({store,auth:suppliers,accounts});
 const credentials=new SharedCredentials({store,keyRing}),supplierCatalog=new SharedSupplierCatalog({store}),registry=new SharedRegistry({store,accounts,auth:suppliers,drafts,credentials,http,...(driverFactory?{driverFactory}:{}),verifyAttribution,catalog:supplierCatalog});
 const commerce=new SharedCommerce({registry}),enquiries=new SharedEnquiries({store,resolveOffer:commerce.resolveEnquiryOffer.bind(commerce)}),quotations=new SharedQuotations({store,runtime:commerce,keyRing});
 if(stripeOptions)billingProviders={...billingProviders,stripe:sharedStripeProvider({store,keyRing,publicOrigin,...stripeOptions})};
 const billing=new SharedBilling({store,accounts,keyRing,providers:billingProviders,enabled:billingEnabled,providerId:billingProviderId});await billing.refresh();
 const stripeWebhook=new SharedStripeWebhook({billing,secret:stripeWebhookSecret});
 const merchant=new SharedMerchant({store,commerce,registry,keyRing,http});if(!verifyAttribution)registry.verifyAttribution=async input=>{await billing.refresh();return billing.enabled&&await billing.current(input.supplierId)&&await merchant.current(input);};
 const accountMail=new SharedAccountMail({auth:suppliers,keyRing:mailKeyRing,publicOrigin,sender:mailSender||configuration.sender(),enabled:mailEnabled,configuration});
 const supplierMfa=new SharedSupplierMfa({auth:suppliers,keyRing,mail:accountMail});
 const buyerAccountMail=new SharedAccountMail({auth:buyers,keyRing:mailKeyRing,publicOrigin,sender:mailSender||configuration.sender(),enabled:mailEnabled,configuration});
 const accountDeletion=new SharedAccountDeletion({store,buyers,suppliers,buyerMail:buyerAccountMail,supplierMail:accountMail,lifecycle,publicOrigin});
 const workspace=new SharedDashboard({store,accounts,drafts,auth:suppliers,enquiries,quotations,registry,credentials,merchant});
 const supplierMedia=new SharedSupplierMedia({store,auth:suppliers,drafts,workspace,publicOrigin,...supplierImageOptions});
 const supplierResearch=new SharedSupplierResearch({store,auth:suppliers,accounts,drafts,...supplierResearchOptions});workspace.research=supplierResearch;
 const supplierHttp=new SharedSupplierHttp({auth:suppliers,drafts,enquiries,quotations,accountMail,secondFactor:supplierMfa,accounts,workspace,clientAddress:request=>requestClientAddress(request,{publicOrigin})}),mobile=new SharedMobileAccess({store,buyers,suppliers});
 const google=googleService||new SharedGoogleLogin({store,configuration,auth:administrators,buyers,...(googleFetch?{fetchImpl:googleFetch}:{})});
 const push=new SharedPush({store,buyers,suppliers,keyRing:pushKeyRing,env:pushEnv,...(pushSend?{send:pushSend}:{})});
 const nativePush=new SharedNativePush({store,buyers,suppliers,keyRing:pushKeyRing,publicOrigin,enabled:nativeEnabled,...(nativeProvider?{provider:nativeProvider}:{})});
 const connectors=new SharedConnectorBridge({store,auth:suppliers,drafts,accounts,credentials,workspace,registry,publicOrigin});
 const websiteResearch=new SharedWebsiteResearch({store,auth:suppliers,drafts,publicOrigin,...websiteResearchOptions});
 const aiTelemetry=new SharedAiTelemetry({store});
 const buyerAssistant=new SharedBuyerAssistant({store,buyers,commerce,publicOrigin,telemetry:aiTelemetry,...buyerAiOptions});
 const recommendations=new BuyerRecommendations({auth:buyers,accounts,commerce,notifier:new RecommendationNotifier({auth:buyers,shared:push,sharedNative:nativePush})});
 workspace.lifecycle=lifecycle;
 const support=new SharedSupport({store,adminAuth:administrators,buyers,accounts}),commissionRates=new SharedCommissionRates({store,accounts,auth:administrators,support}),interests=new SharedInterests({store,support,keyRing:adminKeyRing,auth:administrators}),supportHttp=new SharedSupportHttp({support,buyers,publicOrigin,commissionRates,interests,adminEnabled:adminWorkspaceEnabled});
 const adminMail=new SharedAdminMail({store,configuration,support,auth:administrators,keyRing:adminKeyRing,publicOrigin,inboundEnabled:inboundMailEnabled,enabled:adminWorkspaceEnabled});support.mail=adminMail;support.lifecycle=lifecycle;workspace.mail=adminMail;for(const auth of [buyers,suppliers])auth.onPasswordChanged=(client,user,key)=>adminMail.automatic(client,{userId:user.id,templateId:'password_changed',key});
 const billingHttp=new SharedBillingHttp({billing,suppliers,support,auth:administrators,publicOrigin,enabled:adminWorkspaceEnabled});
 const merchantHttp=new SharedMerchantHttp({merchant,support,auth:administrators,publicOrigin,billing,enabled:adminWorkspaceEnabled});
 const supplierWebhook=new SupplierWebhookService({catalog:supplierCatalog,connection:async id=>{const row=await registry.row(id);if(row)return {supplierId:row.supplier_id,websiteId:row.website_id,config:row.config};return drafts.findPreparedConnection(id);},secret:async context=>credentials.read(context.supplierId,context.websiteId,{role:'supplier',id:context.supplierId,accountId:context.supplierId})}),webhookHttp=new SupplierWebhookHttp({service:supplierWebhook});
 const supplierNotifier=new SupplierNotifier();supplierNotifier.registry=registry;supplierNotifier.credentials=credentials;
 const siteChat=new SiteChatService({connection:async id=>{const row=await registry.row(id);return row?{supplierId:row.supplier_id,websiteId:row.website_id,config:row.config,driver:await registry.driver(row)}:null;}}),siteChatHttp=new SiteChatHttp({service:siteChat});
 const siteChatLimit=async(id,request)=>{const address=requestClientAddress(request,{publicOrigin});return store.transaction(async client=>{for(const [key,max]of[['site-ai:'+id,300],['site-ai-ip:'+address,60]]){const row=(await client.query("INSERT INTO agentibe_auth_limits(id,count,until_at) VALUES($1,1,clock_timestamp()+interval '1 hour') ON CONFLICT(id) DO UPDATE SET count=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN 1 ELSE LEAST(agentibe_auth_limits.count+1,1000000) END,until_at=CASE WHEN agentibe_auth_limits.until_at<=clock_timestamp() THEN clock_timestamp()+interval '1 hour' ELSE agentibe_auth_limits.until_at END RETURNING count",[key])).rows[0];if(row.count>max)return false;}return true;});};
 if(adminWorkspaceEnabled)administrators.availableSections=['overview','suppliers','buyers','support','complaints','queries','connections','finance','attribution','reviews','email','audit','leads','rates','configuration','security'];
 const adminOperations=new SharedAdminOperations({store,auth:administrators,support,accounts,registry,publicOrigin});supportHttp.operations=adminOperations;
 const adminWorkspace=adminWorkspaceEnabled?(token,options)=>adminOperations.snapshot(token,options):null;
 const productionReleaseApproved=process.env.AGENTIBE_PRODUCTION_RELEASE==='approved';
 const readiness=async token=>{await support.operator(token,'overview');const health=await requireSharedSchema(store),worker=(await store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='runtime_worker' AND tenant_id='system' AND updated_at>clock_timestamp()-interval '45 seconds' LIMIT 1")).rowCount,dead=(await store.pool.query("SELECT count(*)::text AS n FROM agentibe_shared_jobs WHERE state='dead'")).rows[0].n;let mail=false;try{await configuration.sender().configured();mail=true;}catch{}const googleState=await configuration.google();return {checkedAt:new Date().toISOString(),storage:'postgres',schemaVersion:health.version,productionReleaseApproved,checks:[{label:'PostgreSQL',status:health.writable?'ready':'action_required',detail:'Shared schema '+health.version+'; no legacy fallback.'},{label:'Business worker',status:worker?'ready':'action_required',detail:worker?'A recent shared heartbeat is present.':'Start the configured shared business worker.'},{label:'Failed background jobs',status:dead==='0'?'ready':'action_required',detail:dead+' dead-letter jobs require operational review.'},{label:'Transactional email',status:mail?'configured':'configuration_required',detail:mail?'Configured SMTP can submit messages; confirm real delivery separately.':'Verify SMTP and grant outbound permission.'},{label:'Supplier commission collection',status:billing.enabled&&billing.providers[billing.providerId]?'configured':'configuration_required',detail:'Buyer checkout stays on supplier websites. Verify provider eligibility, supplier mandates and reconciliation in sandbox before live collection.'},{label:'Buyer Google sign-in',status:googleState.configured?'configured':'configuration_required',detail:'Buyer-only OAuth. Complete a real buyer sign-in to verify the saved client and callback.'},{label:'OpenAI connection',status:process.env.OPENAI_API_KEY?.trim()?'configured':'configuration_required',detail:'Checks server credential presence only. No AI request is made and credential validity is not established.'},{label:'Release acceptance',status:'validation_required',detail:'Validate real suppliers, devices, provider events, target load and failover. This report does not certify production readiness.'}]};};
 const adminHttp=new SharedAdminHttp({auth:administrators,publicOrigin,configuration,workspace:adminWorkspace,readiness:adminWorkspaceEnabled?readiness:null,monitoring:adminWorkspaceEnabled?token=>adminOperations.monitoring(token):null});
 const extensionDevices=new SharedExtensionDevices({store,auth:suppliers,publicOrigin});
 const accountLanguageService=new SharedAccountLanguage({store,buyers,suppliers,publicOrigin});
 const boundary=async(request,response,{json,body})=>{
  if(await accountLanguageService.handle(request,response,{json,body}))return true;
  if(await accountDeletion.handle(request,response,{json,body}))return true;
  if(await extensionDevices.handle(request,response,{json,body}))return true;
  if(await supplierMedia.handle(request,response,{json,body}))return true;
  if(await adminMail.handle(request,response,{json,body}))return true;
  if(await handlePaystackWebhook(request,response,{configuration,json}))return true;
  if(await stripeWebhook.handle(request,response,{json,body}))return true;
  if(await billingHttp.handle(request,response,{json,body}))return true;
  if(await merchantHttp.handle(request,response,{json,body}))return true;
  if(await webhookHttp.handle(request,response,{json,body}))return true;
  if(await siteChatHttp.handle(request,response,{json,body,limit:id=>siteChatLimit(id,request)}))return true;
  if(await connectors.handle(request,response,{json,body}))return true;
  if(await websiteResearch.handle(request,response,{json,body}))return true;
  if(await nativePush.handle(request,response,{json,body}))return true;
  if(await buyerAssistant.handle(request,response,{json,body}))return true;
  if(await handleInterest(request,response,{service:async()=>interests,json,publicOrigin}))return true;
  if(await supportHttp.handle(request,response,{json,body}))return true;
  if(await adminHttp.handle(request,response,{json,body}))return true;
  if(await push.handle(request,response,{json,body}))return true;
  const path=new URL(request.url,'http://local').pathname;
  if(['/api/buyer-forgot-password','/api/buyer-reset-password'].includes(path)){
   try{if(request.method!=='POST')throw Object.assign(Error('Use POST.'),{status:405});if(request.headers.origin!==publicOrigin||!request.headers['content-type']?.startsWith('application/json')||request.headers['sec-fetch-site']==='cross-site')throw Object.assign(Error('Same-origin JSON required.'),{status:403});const input=await body(request,4096),address=requestClientAddress(request,{publicOrigin});const result=path.endsWith('forgot-password')?await buyerAccountMail.requestReset(input,address,requestLanguage(request)):await buyers.resetPassword(input,address);json(response,200,{...result,...(result.changed?{message:'Password updated. Sign in with your new password.'}:{})});}catch(error){json(response,error.status||503,{error:error.status?error.message:'Account recovery is temporarily unavailable.'});}return true;
  }
  if(path==='/api/public/legal'){if(request.method!=='GET'){json(response,405,{error:'Use GET.'});return true;}try{const saved=await store.get('admin_config','platform','privacy');json(response,200,publicPrivacy(saved?.data?.value||{},saved?.revision||0));}catch{json(response,503,{configured:false,error:'Policy information is temporarily unavailable.'});}return true;}
  if(path==='/api/public/social-links'){
   if(request.method!=='GET'){json(response,405,{error:'Use GET.'});return true;}
   try{json(response,200,await configuration.publicSocial());}catch{json(response,503,{links:[]});}return true;
  }
  if(path==='/health/ready'){
   try{if(request.method!=='GET'){json(response,405,{error:'Use GET.'});return true;}const health=await requireSharedSchema(store);if(requireWorkerHeartbeat&&!(await store.pool.query("SELECT 1 FROM agentibe_shared_documents WHERE domain='runtime_worker' AND tenant_id='system' AND updated_at>clock_timestamp()-interval '45 seconds' LIMIT 1")).rowCount)throw Error('Business worker is unavailable.');json(response,200,{status:'ready',storage:'postgres',schemaVersion:health.version,scope:'supported_shared_routes',productionReleaseApproved});}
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
 return {supplierMfa,extensionDevices,supplierMedia,adminMail,supplierResearch,stripeWebhook,billing,billingHttp,adminOperations,merchant,merchantHttp,connectors,websiteResearch,nativePush,buyerAssistant,aiTelemetry,recommendations,interests,commissionRates,support,supportHttp,adminWorkspace,configuration,google,administrators,adminHttp,push,store,accounts,drafts,buyers,suppliers,credentials,registry,commerce,enquiries,quotations,mobile,accountMail,buyerAccountMail,accountDeletion,supplierHttp,workspace,supplierNotifier,handlerOptions:{recommendationService:recommendations,supplierWebhookService:supplierWebhook,roleClientAddress:request=>requestClientAddress(request,{publicOrigin}),...(adminWorkspaceEnabled?{adminAuthService:administrators}:{}),buyerService:buyers,accountService:accounts,commerceService:commerce,enquiryService:enquiries,quotationService:quotations,mobileAccessService:mobile,supplierHttpService:supplierHttp,googleService:google,sharedRuntimeBoundary:boundary,startEmailWorker:false}};
}
