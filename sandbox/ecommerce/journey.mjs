import {createEcommerceSandbox,sellerOrigin,products} from './server.mjs';
import {methodConfig,universalOffers,sandboxSecret} from './methods.mjs';
import {SupplierCatalog} from '../../backend/src/supplier-catalog.mjs';
import {SupplierWebhookService} from '../../backend/src/supplier-webhook.mjs';
import {createHmac} from 'node:crypto';
import {SupplierAccounts} from '../../backend/src/accounts.mjs';
import {SupplierDashboard} from '../../backend/src/supplier-dashboard.mjs';
import {CommerceRuntime} from '../../backend/src/commerce.mjs';
import {BuyerAuth} from '../../backend/src/buyer-auth.mjs';
import {readOfferImage} from '../../backend/src/offer-media.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';

export async function createSandboxJourney({method='woocommerce',commercialForTests=false}={}){
 const fault={};const shop=createEcommerceSandbox({method,fault});await new Promise(r=>shop.listen(0,'127.0.0.1',r));
 const shopLocal='http://127.0.0.1:'+shop.address().port;
 const evidence={supplierRequests:0,imageRequests:0};
 // Test-only transport maps exactly one fictional HTTPS host to the local shop.
 // Production approvedUrl/DNS and image security policies remain unchanged.
 async function transport(url,options={}){
  const parsed=new URL(url);if(parsed.origin!==sellerOrigin)throw Error('Sandbox transport refuses another supplier');
  const response=await fetch(shopLocal+parsed.pathname+parsed.search,{method:options.method||'GET',headers:{...options.headers,...(options.body?{'Content-Type':'application/json'}:{})},...(options.body?{body:JSON.stringify(options.body)}:{})});
  if(!response.ok)throw Error('Sandbox supplier request failed');
  if(parsed.pathname.startsWith('/media/')){evidence.imageRequests++;return {data:Buffer.from(await response.arrayBuffer()),headers:{'content-type':response.headers.get('content-type')}};}
  evidence.supplierRequests++;return {data:await response.json(),headers:{}};
 }
 const owner={id:'sandbox-owner',accountId:'sandbox-seller',role:'supplier'},admin={id:'sandbox-operator',role:'admin'};
 const accounts=new SupplierAccounts();
 await accounts.create({businessName:'SANDBOX ecommerce seller',website:sellerOrigin,country:'BH',area:'Manama'},owner);
 await accounts.setAgreement(owner.accountId,{id:'sandbox-only',currency:'BHD',rateBps:500,eligibleBasis:'Fictional test only; no payments',evidenceRef:'isolated sandbox'},admin);
 await accounts.acceptCommissionAgreement(owner.accountId,{agreementFingerprint:accounts.agreementFingerprint(owner.accountId)},owner);
 const config={id:'sandbox-ecommerce',ownerAccountId:owner.accountId,name:'SANDBOX ecommerce seller',supplierCountry:'BH',supplierArea:'Manama',...methodConfig(method),baseUrl:sellerOrigin,categories:['goods'],productGroupIds:['phones'],enabled:false};
 const site={id:'primary',url:sellerOrigin,setup:{productSystem:method,connectionDraft:config}};
 const catalog=new SupplierCatalog();
 let feed=null;
 if(config.type==='webhook-catalog'){
  feed=new SupplierWebhookService({catalog,connection:async()=>({supplierId:owner.accountId,websiteId:site.id,config}),secret:async()=>sandboxSecret});
  if(config.feedAdapter==='universal'){
   const raw=Buffer.from(JSON.stringify({id:'sandbox-initial',type:'catalog.upsert',data:{offers:universalOffers(products(),config.id)}})),timestamp=String(Math.floor(Date.now()/1000));
   await feed.receive(config.id,raw,{timestamp,signature:createHmac('sha256',sandboxSecret).update(timestamp+'.').update(raw).digest('hex')});
  }else for(const p of products()){
   const body=config.feedAdapter==='woocommerce'?{...p,price:(Number(p.price)/100).toFixed(2),stock_status:'instock',status:'publish'}:{id:p.id,title:p.name,handle:'products/'+p.slug,status:'active',body_html:p.description,images:p.images,variants:[{id:p.id,title:'Default Title',price:(Number(p.price)/100).toFixed(2),sku:p.sku,inventory_quantity:2,inventory_management:'shopify'}]};
   const raw=Buffer.from(JSON.stringify(body));await feed.receive(config.id,raw,{eventId:'sandbox-'+p.id,topic:config.feedAdapter==='woocommerce'?'product.created':'products/create',signature:createHmac('sha256',sandboxSecret).update(raw).digest('base64')});
  }
 }
 const dashboard=new SupplierDashboard({file:':memory:',testHttp:transport,catalog});
 if(config.tokenEnv)await dashboard.act(owner.accountId,{action:'credential_save',websiteId:site.id,secret:sandboxSecret},owner,{accounts,draft:{websites:[site]}});
 await dashboard.act(owner.accountId,{action:'connection_test',websiteId:site.id,query:'smartphone',confirmReadOnly:true},owner,{accounts,draft:{websites:[site]}});
 const runtime=new CommerceRuntime({accounts,dashboard,siteReader:(id,website)=>id===owner.accountId&&website===site.id?site:null,http:transport,catalog});
 let review=null;
 if(commercialForTests){
  await accounts.recordCommissionCollectionSetup(owner.accountId,{eventId:'sandbox-collection-only',provider:'fictional-local-fixture',providerAccountRef:'sandbox-merchant',evidenceRef:'Synthetic test only; no provider connected',mode:'deduct_at_checkout',status:'verified',agreementFingerprint:accounts.agreementFingerprint(owner.accountId)},{id:'sandbox-integration',accountId:owner.accountId,role:'integration'});
  await accounts.attachConnection(owner.accountId,config.id,owner);await accounts.approve(owner.accountId,{connectionId:config.id,authorityRef:'Fictional fixture ownership',acceptanceRef:'Fictional fixture approval'},admin);
  runtime.publish(owner.accountId,site.id,{evidenceRef:'Isolated bulk workflow test',mediaDisplayApproved:true,trackingApproved:true},admin);
 }else{
  review=runtime.operator.request(owner.accountId,site.id,owner);
  runtime.operator.approve(review.id,{authorityRef:'Owned fictional local fixture',reason:'Isolated read-only image acceptance',mediaDisplayApproved:true},admin);
  runtime.operator.activate(review.id,admin);
 }
 const buyers=new BuyerAuth({file:':memory:'});
 const app=createPreviewServer({accountService:accounts,dashboardService:dashboard,commerceService:runtime,buyerService:buyers,
  converseBuyer:async()=>{throw Error('AI unavailable in isolated image acceptance; use manual review.');},
  offerImage:(offer,index,preview)=>readOfferImage(offer,index,preview,{transportFactory:()=>transport})});
 return {app,shop,shopLocal,runtime,accounts,dashboard,owner,evidence,config,catalog,feed,fault,reviewId:review?.id,admin,async close(){await Promise.all([new Promise(r=>app.listening?app.close(r):r()),new Promise(r=>shop.close(r))]);runtime.close();dashboard.close();buyers.close();catalog.close();}};
}
