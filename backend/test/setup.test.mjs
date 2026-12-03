import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareSupplierSetup,connectorPackageFiles } from '../src/connections/setup.mjs';

const profile={id:'fixture-seller',accountId:'fixture-account',name:'Fictional supplier',website:'https://seller.example.com',supplierCountry:'NG',supplierArea:'Lagos',categories:['goods']};
test('Shopify produces a disabled account-bound draft and private-token reference only',()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'shopify'});
 assert.equal(plan.ownerAccountId,'fixture-account');assert.equal(plan.route,'authorize_storefront_api');assert.equal(plan.connectionDraft.enabled,false);assert.equal(plan.connectionDraft.authorization.approved,false);assert.ok(plan.connectionDraft.tokenEnv);assert.equal(plan.connectionDraft.token,undefined);
});
test('public WooCommerce search does not unnecessarily request administrator credentials',()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'woocommerce'});assert.equal(plan.route,'connect_public_product_search');assert.equal(plan.connectionDraft.tokenEnv,undefined);
});
test('frontend technology alone cannot identify the commerce backend',()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'React'});assert.equal(plan.productSystem,'unknown');assert.equal(plan.route,'identify_product_backend');
});
test('special-asset categories do not silently use the goods adapter',()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'shopify',categories:['land']});assert.equal(plan.route,'custom_category_mapping');assert.equal(plan.connectionDraft.type,'agentify-search');
});
test('existing APIs preserve reviewed endpoint and require contract mapping',()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'custom',connectionMethod:'existing_api',apiBaseUrl:'https://api.seller.example.com',searchPath:'/search/agentify'});assert.equal(plan.connectionDraft.searchPath,'/search/agentify');assert.equal(plan.connectionDraft.baseUrl,'https://api.seller.example.com');assert.ok(plan.notices.some(n=>n.includes('mapped by an adapter')));
});
test('credentials, URL secrets and unsafe output identifiers cannot enter profiles',()=>{
 for(const extra of [{apiKey:'do-not-store'}, {credentials:{token:'do-not-store'}},{website:'https://user:secret@seller.example.com'},{website:'https://seller.example.com?key=secret'},{id:'../escape'},{searchPath:'//other.example.com'}])assert.throws(()=>prepareSupplierSetup({...profile,...extra}));
});
test('connector package contains no generated secret and deliberately awaits real search mapping',async()=>{
 const plan=prepareSupplierSetup({...profile,productSystem:'custom',connectionMethod:'generate_connector'});const files=await connectorPackageFiles(plan);
 assert.ok(files['server.mjs'].includes("'127.0.0.1'"));assert.ok(files['product-search.mjs'].includes('has not been implemented'));assert.ok(files['src/connections/seller-bridge.mjs']);assert.ok(files['src/engine.mjs']);assert.equal(Object.keys(files).some(k=>k==='.env'||k==='.env.local'),false);
});
test('package generation requires the explicit supplier-side installation route',async()=>{
 await assert.rejects(connectorPackageFiles(prepareSupplierSetup({...profile,productSystem:'custom',connectionMethod:'existing_api'})));
});
