import {validateProductGroups} from '../product-groups.mjs';
import {validateServiceGroups} from '../service-groups.mjs';
import { readFile } from 'node:fs/promises';
import { approvedUrl } from './transport.mjs';
import {resolveSupplierRegion} from '../subdivisions.mjs';

const systems=['woocommerce','shopify','bigcommerce','adobe','universal','push_feed','custom','unknown'];
export function prepareSupplierSetup(input) {
  if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('Supplier profile required');
  const allowed=['id','name','accountId','website','productSystem','supplierCountry','supplierArea','supplierRegionCode','supplierRegionName','supplierLat','supplierLng','serviceRadiusKm','categories','productGroupIds','serviceGroupIds','connectionMethod','apiBaseUrl','searchPath','frontend','feedAdapter','feedCurrency','notifyUrl','siteChat'];
  if(Object.keys(input).some(key=>!allowed.includes(key)))throw new Error('Unsupported setup field; credentials must use a secure separate workflow');
  if(Object.keys(input).some(key=>/secret|password|api.?key|access.?token/i.test(key)))throw new Error('Do not put credentials in setup profiles. Use the secure credential workflow.');
  if(typeof input.id!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(input.id)||typeof input.name!=='string'||!input.name.trim())throw new Error('Supplier id/name required');
  if(typeof input.accountId!=='string'||!input.accountId.trim())throw new Error('Attach the connection to a supplier account');
  const website=approvedUrl(input.website);if(website.search)throw new Error('Submit the website without query parameters');
  const apiBase=input.apiBaseUrl?approvedUrl(input.apiBaseUrl):website;if(apiBase.search)throw new Error('API endpoints must not contain query parameters or credentials');
  if(input.searchPath!==undefined&&(typeof input.searchPath!=='string'||!input.searchPath.startsWith('/')||input.searchPath.startsWith('//')||/[?#]/.test(input.searchPath)))throw new Error('Supply a same-origin relative search path');
  const system=systems.includes(input.productSystem)?input.productSystem:'unknown';
  const categories=input.categories||['goods'];
  if(!Array.isArray(categories)||!categories.length||categories.some(c=>!['goods','vehicle','property','land','services'].includes(c)))throw new Error('Declare the category mapping');
  if(!/^[A-Z]{2}$/.test(input.supplierCountry||''))throw new Error('Supplier business country required');
  const numeric=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):undefined;
  input={...input,supplierLat:numeric(input.supplierLat),supplierLng:numeric(input.supplierLng),serviceRadiusKm:numeric(input.serviceRadiusKm)};
  if(input.supplierLat!==undefined||input.supplierLng!==undefined){if(typeof input.supplierLat!=='number'||!Number.isFinite(input.supplierLat)||input.supplierLat<-90||input.supplierLat>90||typeof input.supplierLng!=='number'||!Number.isFinite(input.supplierLng)||input.supplierLng<-180||input.supplierLng>180)throw new Error('Supplier latitude and longitude are required together in valid ranges');}
  if(input.serviceRadiusKm!==undefined&&(typeof input.serviceRadiusKm!=='number'||!Number.isFinite(input.serviceRadiusKm)||input.serviceRadiusKm<1||input.serviceRadiusKm>1000))throw new Error('Service radius must be 1–1,000 km');
  const categoryNeedsMapping=!['custom','universal','push_feed'].includes(system)&&categories.some(c=>c!=='goods');
  const route=system==='unknown'?'identify_product_backend':system==='push_feed'?'publish_catalog_feed':categoryNeedsMapping?'custom_category_mapping':system==='custom'?(input.connectionMethod==='existing_api'?'connect_standard_api':'generate_connector'):system==='shopify'?'authorize_storefront_api':['bigcommerce','adobe','universal'].includes(system)?'connect_supported_catalogue_api':'connect_public_product_search';
  const tokenEnv='AGENTIBE_'+input.id.replace(/-/g,'_').toUpperCase()+'_SEARCH_TOKEN';
  const config={id:input.id,ownerAccountId:input.accountId,name:input.name.trim(),type:system==='woocommerce'&&!categoryNeedsMapping?'woocommerce':system==='shopify'&&!categoryNeedsMapping?'shopify':system==='universal'?'agentibe-v2':system==='push_feed'?'webhook-catalog':['bigcommerce','adobe'].includes(system)&&!categoryNeedsMapping?system:'agentify-search',baseUrl:apiBase.href.replace(/\/$/,''),enabled:false,supplierCountry:input.supplierCountry,supplierArea:input.supplierArea||'',categories,mediaDisplayApproved:false,authorization:{approved:false,approvedBy:null,evidenceRef:null}};
  if(input.productGroupIds!==undefined){validateProductGroups(input.productGroupIds);if(!categories.includes('goods')&&input.productGroupIds.length)throw Error('Product groups require goods');config.productGroupIds=input.productGroupIds;}
  if(input.serviceGroupIds!==undefined){validateServiceGroups(input.serviceGroupIds);if(!categories.includes('services')&&input.serviceGroupIds.length)throw Error('Service groups require a service category');config.serviceGroupIds=input.serviceGroupIds;}
  if(config.type==='shopify'){config.apiVersion='2026-10';config.tokenEnv=tokenEnv;}
  if(['bigcommerce','agentibe-v2','webhook-catalog'].includes(config.type))config.tokenEnv=tokenEnv;
  if(['bigcommerce','adobe'].includes(config.type)){config.graphqlPath='/graphql';if(config.type==='adobe')config.deployment='paas';}
  if(config.type==='webhook-catalog'){const adapter=['universal','woocommerce','shopify'].includes(input.feedAdapter)?input.feedAdapter:'universal';config.feedAdapter=adapter;if(adapter!=='universal'){if(!/^[A-Z]{3}$/.test(input.feedCurrency||''))throw new Error('Declare the store currency for the platform feed');config.feedCurrency=input.feedCurrency;}}
  if(input.supplierLat!==undefined){config.supplierLat=input.supplierLat;config.supplierLng=input.supplierLng;}
  if(input.serviceRadiusKm!==undefined)config.serviceRadiusKm=input.serviceRadiusKm;
  if(input.siteChat===true)config.siteChat=true;
  if(input.notifyUrl!==undefined){const notify=approvedUrl(input.notifyUrl);if(notify.origin!==apiBase.origin||notify.search)throw new Error('The notification endpoint must be an approved same-website HTTPS URL');config.notifyUrl=notify.href;}
  if(config.type==='agentibe-v2')config.searchPath=input.searchPath&&input.searchPath!=='/agentify/v1/search'?input.searchPath:'/agentibe/v2/search';
  if(config.type==='agentibe-v2'&&config.searchPath.endsWith('/search')){const prefix=config.searchPath.slice(0,-7);config.lookupPath=prefix+'/offer-lookup';config.policiesPath=prefix+'/policies';config.knowledgePath=prefix+'/knowledge';}
  if(config.type==='agentify-search'){config.searchPath=input.searchPath||'/agentify/v1/search';config.tokenEnv=tokenEnv;}
  const steps=system==='shopify'?[
    'Open the supplier-controlled Shopify admin and configure an authorized Storefront API integration, for example through the Headless channel.',
    'Review product-read permissions and publish only the intended products to that storefront.',
    'Provide the shop API hostname, pinned API version and private Storefront token through a secure server-side credential flow.',
    'Run a read-only sample search; preview variants, price basis, missing information and permitted media.'
  ]:system==='woocommerce'?[
    'Confirm that the public Store API product search is available for the supplier-approved product set.',
    'Use the existing public endpoint without asking for an unnecessary admin password or REST key.',
    'If protected/extra fields are required, select an authorized custom connector or a separately implemented protected adapter.',
    'Run sample product searches and review currency minor units, variable products and image permission.'
  ]:['bigcommerce','adobe','universal'].includes(system)?[
    'Confirm the platform/deployment and supported read-only catalogue schema. Adobe SaaS requires a separately mapped Catalog Service adapter.',
    'For BigCommerce provide an authorised Storefront token; for the universal adapter implement the documented product/service search response and dedicated credential.',
    'Configure the approved API origin and search path. Search responses must preserve variants, source evidence, price basis and unsupported requirements.',
    'Run a representative read test. Product-parent prices are not exact variant quotes; booking slots are not reservations.'
  ]:system==='push_feed'?[
    'Store this website’s dedicated signing credential through the secure credential flow; the website signs every catalog event with it.',
    'Publish offers to the signed catalog webhook (POST /api/supplier-webhook/<connection-id>) whenever products or services change; pushed data expires after 7 days without a refresh.',
    'Offers and supplier knowledge must follow the universal 2.0-draft contract and keep source URLs on the connected website origin.',
    'Run a read-only sample search after the first feed publish; prices and stock are feed snapshots, not live values.'
  ]:system==='custom'?[
    'Preferred: follow the guided connector setup and provision supplier-controlled search access; an existing compatible API remains an optional route.',
    'Map the supplier product search function to the shared request/response contract; do not create a duplicate catalog.',
    'Deploy under the supplier-controlled HTTPS website and provision a dedicated search-only credential securely.',
    'Submit the approved endpoint and secret reference; test source data and preview before activation.'
  ]:[
    'Identify the commerce/product backend; React, Vue, Angular or Next.js alone is insufficient.',
    'Offer assisted setup without claiming an API has been generated or connected.'
  ];
  const supplierRegion=resolveSupplierRegion(input.supplierCountry,input.supplierRegionCode,input.supplierRegionName);if(supplierRegion)config.supplierRegion=supplierRegion;
  return {setupVersion:'1.1',id:input.id,ownerAccountId:input.accountId,state:'awaiting_supplier_access',website:website.href,productSystem:system,route,preferredMethod:'supplier_controlled_guided_setup',choices:['get_connector_or_setup_guide','connect_existing_api'],permissionScope:['product_search_read'],steps,connectionDraft:config,
    activationGates:['business_and_domain_authority','approved_endpoint_and_scopes','secure_credential_reference_if_required','representative_search_test','field_and_media_review','supplier_preview_confirmation','operator_capability_acceptance'],
    notices:[...(categoryNeedsMapping?['This category needs custom mapping; the goods storefront driver is not sufficient.']:[]),...(input.connectionMethod==='existing_api'?['An existing API must match the shared contract or be mapped by an adapter; submitting its URL alone does not establish compatibility.']:[]),...(system==='push_feed'?['The website pushes catalog snapshots to Agentibe; prices and availability shown to buyers are supplier-pushed snapshots, not live reads.']:[]),'The draft is disabled. No remote API, key or website change has been created.','Account ownership must be enforced by the authenticated application service; this local module is not that service.']};
}

/** Creates package CONTENTS only. No deployment, key creation, or filesystem writes. */
export async function connectorPackageFiles(plan) {
  if(!plan||plan.productSystem!=='custom'||plan.route!=='generate_connector')throw new Error('Choose the custom generated-connector route first');
  const files={};
  for(const name of ['categories.mjs','engine.mjs','search-policy.mjs','supplier-matching.mjs','offer-costs.mjs','offer-media.mjs','connections/transport.mjs','service-demand.mjs','service-groups.mjs','product-groups.mjs','connections/seller-bridge.mjs'])files['src/'+name]=await readFile(new URL('../'+name,import.meta.url),'utf8');
  files['package.json']=JSON.stringify({name:'agentify-seller-search-connector',version:'0.1.0',private:true,type:'module',engines:{node:'>=22'},scripts:{start:'node server.mjs'}},null,2)+'\n';
  files['server.mjs']="import http from 'node:http';\nimport { createSellerSearchHandler } from './src/connections/seller-bridge.mjs';\nimport { searchProducts } from './product-search.mjs';\nconst handler=createSellerSearchHandler({token:process.env.AGENTIBE_SEARCH_TOKEN,search:searchProducts});\nconst port=Number(process.env.PORT||8080);\nif(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');\nhttp.createServer(handler).listen(port,'127.0.0.1',()=>console.log('Seller connector listening behind the local HTTPS gateway'));\n";
  files['product-search.mjs']="export async function searchProducts(requirement){\n  // Your developer maps the existing product search/database here.\n  // Return {listings:[canonical listing records],hasMore:false,unsupportedFilters:[]}.\n  // Do not return fixture/example inventory as real offers.\n  throw new Error('Supplier product search mapping has not been implemented');\n}\n";
  files['.gitignore']='.env\n.env.local\nnode_modules/\n';
  files['README.md']='# Agentibe supplier connector template\n\nGenerated template, not a deployed or ready connection.\n\n1. Replace product-search.mjs with a read-only mapping to your real product service.\n2. Provision AGENTIBE_SEARCH_TOKEN securely (at least 32 bytes); never paste it into chat or commit it. No credential is included.\n3. Mount the local service behind your approved HTTPS gateway at /agentify/v1/search.\n4. Configure request budgets, access logs without secrets, rotation/revocation and source permissions.\n5. Test the JSON contract and buyer-visible fields; submit the endpoint through Agentibe secure onboarding.\n\nThe server binds to loopback only and refuses startup without a credential. The sample mapping deliberately fails until implemented; it never invents inventory. Production authentication, TLS, deployment and operational review remain supplier responsibilities.\n';
  return files;
}
