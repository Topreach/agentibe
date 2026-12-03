import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { makeDriver as makeBaseDriver, loadDrivers } from '../src/connections/drivers.mjs';
import { createTransport, approvedUrl, isPublicAddress, ConnectionError } from '../src/connections/transport.mjs';
import { createSellerSearchHandler } from '../src/connections/seller-bridge.mjs';
import { retrieve, presentListing } from '../src/engine.mjs';

const makeDriver=(config,options={})=>makeBaseDriver(config,{accountAccess:async()=>({id:'fixture-account',status:'active',connectionAccepted:true}),...options});
const config={id:'fixture-seller',ownerAccountId:'fixture-account',name:'Fictional fixture supplier',type:'woocommerce',baseUrl:'https://seller.example.com',enabled:true,categories:['goods'],supplierCountry:'NG',supplierArea:'Lagos',mediaDisplayApproved:false,authorization:{approved:true,approvedBy:'test-only',evidenceRef:'fixture-not-real-permission'}};
const request={category:'goods',transaction:'buy',scope:'local',buyerCountry:'NG',searchArea:'Lagos',searchPhrase:'keyboard & mouse',quantity:12,mode:'Wholesale'};
const product={id:1,name:'Keyboard',type:'simple',permalink:'https://seller.example.com/keyboard',sku:'K1',prices:{price:'4899',currency_minor_unit:2,currency_code:'USD'},is_in_stock:true,is_purchasable:true,images:[{src:'https://seller.example.com/photo.jpg',alt:'Keyboard'}]};
const listing={id:'one',category:'goods',transaction:'buy',title:'Keyboard',supplier:{id:'upstream',country:'NG'},price:{amount:48,currency:'USD',basis:'per_unit'},source:{url:'https://seller.example.com/keyboard',retrievedAt:'2026-11-09T00:00:00Z'},attributes:{},media:[]};

test('WooCommerce encodes search, interprets minor units and preserves unknowns',async()=>{
 let url;const driver=makeDriver(config,{http:async u=>{url=new URL(u);return {data:[product],headers:{'x-wp-totalpages':'2'}};}});
 const result=await driver.search(request);
 assert.equal(url.searchParams.get('search'),'keyboard & mouse');assert.equal(result.listings[0].price.amount,48.99);
 assert.equal(result.listings[0].attributes.sku.value,'K1');assert.equal(result.listings[0].attributes.model,undefined);
 assert.equal(result.coverage.hasMore,true);assert.equal(result.coverage.exhaustive,false);
 assert.ok(result.unsupportedFilters.includes('wholesale_pricing'));assert.deepEqual(presentListing(result.listings[0]).media,[]);
});
test('variable parents are not priced as an exact selected variant; protected products skipped',async()=>{
 const driver=makeDriver(config,{http:async()=>({data:[{...product,has_options:true},{...product,id:2,is_password_protected:true}],headers:{}})});
 const result=await driver.search(request);assert.equal(result.listings.length,1);assert.equal(result.listings[0].price.amount,null);assert.equal(result.listings[0].price.isVariantRange,true);
});
test('Shopify preserves variant identities and does not equate sale availability to stock',async()=>{
 let sent;const driver=makeDriver({...config,type:'shopify',apiVersion:'2026-10',tokenEnv:'FIXTURE_TOKEN'},{env:{FIXTURE_TOKEN:'fixture-only-not-a-real-key'},http:async(u,o)=>{sent={url:u,...o};return {data:{data:{search:{pageInfo:{hasNextPage:false},nodes:[{id:'p1',title:'Keyboard',onlineStoreUrl:product.permalink,images:{nodes:[]},variants:{pageInfo:{hasNextPage:true},nodes:[{id:'gid://shopify/ProductVariant/123',title:'Black',sku:'K-B',availableForSale:true,price:{amount:'49.00',currencyCode:'USD'}},{id:'gid://shopify/ProductVariant/124',title:'White',availableForSale:false,price:{amount:'51.00',currencyCode:'USD'}}]}}]}}}};}});
 const result=await driver.search(request);assert.equal(result.listings.length,2);assert.notEqual(result.listings[0].id,result.listings[1].id);assert.equal(result.listings[0].attributes.stock,undefined);assert.equal(result.listings[0].attributes.availability.value,true);assert.equal(result.coverage.hasMore,true);assert.equal(sent.headers['Shopify-Storefront-Private-Token'],'fixture-only-not-a-real-key');assert.equal(sent.body.variables.query,request.searchPhrase);
});
test('standard custom driver stamps known supplier identity and shares destination area only',async()=>{
 let body;const driver=makeDriver({...config,type:'agentify-search',searchPath:'/agentify/v1/search'},{http:async(u,o)=>{body=o.body;return {data:{listings:[{...listing,supplier:{id:'fake',country:'US'}}],page:{hasMore:false}}};}});
 const result=await driver.search({...request,destination:{country:'NG',area:'Lagos',street:'PRIVATE',email:'PRIVATE'}});
 assert.deepEqual(body.destination,{country:'NG',area:'Lagos'});assert.equal(result.listings[0].supplier.country,'NG');assert.equal(result.listings[0].id,'fixture-seller:one');assert.equal(JSON.stringify(body).includes('PRIVATE'),false);
});
test('disabled connections, missing permissions and duplicate IDs cannot activate',async()=>{
 assert.deepEqual(loadDrivers([{...config,enabled:false}]),[]);
 assert.throws(()=>makeDriver({...config,authorization:{approved:'false'}}));
 assert.throws(()=>loadDrivers([config,config]));
 const disabled=makeDriver({...config,enabled:false},{http:async()=>{throw Error('Must not call');}});
 await assert.rejects(disabled.search(request),{code:'unauthorized'});
});
test('standard endpoint cannot escape approved origin',async()=>{
 const driver=makeDriver({...config,type:'agentify-search',searchPath:'//other.example.com/search'},{http:async()=>{throw Error('Must not call');}});
 await assert.rejects(driver.search(request));
});
test('connection failure types and coverage survive aggregation',async()=>{
 const good=makeDriver(config,{http:async()=>({data:[product],headers:{}})});
 const bad=makeDriver({...config,id:'limited'},{http:async()=>{throw new ConnectionError('rate_limited','Fixture');}});
 const result=await retrieve(request,[good,bad]);assert.equal(result.status,'partial');assert.equal(result.attempts[1].status,'rate_limited');assert.equal(result.attempts[0].coverage.exhaustive,false);
});
test('health means reachable search, not verified identity or live fulfillment',async()=>{
 const result=await makeDriver(config,{http:async()=>({data:[],headers:{}})}).health();
 assert.equal(result.status,'search_reachable');assert.ok(result.notVerified.includes('supplier_identity'));
});
test('non-public endpoints and special addresses are rejected',()=>{
 for(const url of ['http://seller.example.com','https://localhost','https://127.0.0.1','https://[::1]','https://user:secret@seller.example.com','https://seller.example.com:8443'])assert.throws(()=>approvedUrl(url));
 for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','100.64.1.1','192.168.1.1','::1','::ffff:127.0.0.1','2001:db8::1'])assert.equal(isPublicAddress(ip),false,ip);
 assert.equal(isPublicAddress('8.8.8.8'),true);assert.equal(isPublicAddress('2606:4700:4700::1111'),true);
});
test('mixed public/private DNS is blocked before opening a socket',async()=>{
 let called=false;const send=createTransport({origin:config.baseUrl,resolve:async()=>[{address:'8.8.8.8',family:4},{address:'127.0.0.1',family:4}],requestImpl:()=>{called=true;}});
 await assert.rejects(send(config.baseUrl),{code:'blocked_endpoint'});assert.equal(called,false);
});
function mockWire(status,body='{}',extra={}){
 let calls=0;let options;
 return {get calls(){return calls;},get options(){return options;},request:(url,o,callback)=>{calls++;options=o;const req=new EventEmitter();req.write=()=>{};req.destroy=()=>{};req.end=()=>queueMicrotask(()=>{const res=Readable.from([Buffer.from(body)]);res.statusCode=status;res.headers={'content-type':'application/json',...extra};callback(res);});return req;}};
}
test('transport pins resolved address, preserves TLS hostname and parses bounded JSON',async()=>{
 const wire=mockWire(200,'{"ok":true}');let resolutions=0;
 const send=createTransport({origin:config.baseUrl,resolve:async()=>{resolutions++;return [{address:'8.8.8.8',family:4}];},requestImpl:wire.request});
 assert.equal((await send(config.baseUrl)).data.ok,true);assert.equal(resolutions,1);assert.equal(wire.options.servername,'seller.example.com');
 wire.options.lookup('seller.example.com',{},(err,address)=>assert.equal(address,'8.8.8.8'));
});
test('redirects and authentication/rate errors are not followed or exposed as no match',async()=>{
 for(const [status,code]of [[302,'redirect_blocked'],[401,'unauthorized'],[429,'rate_limited']]){
 const wire=mockWire(status);const send=createTransport({origin:config.baseUrl,resolve:async()=>[{address:'8.8.8.8',family:4}],requestImpl:wire.request});
 await assert.rejects(send(config.baseUrl),{code});assert.equal(wire.calls,1);
 }
});
test('malformed, oversized and wrong-type supplier responses fail closed',async()=>{
 for(const [body,type,maxBytes]of [['bad json','application/json',100],['{"large":"123456789"}','application/json',8],['{}','text/html',100]]){
 const wire=mockWire(200,body,{'content-type':type});const send=createTransport({origin:config.baseUrl,resolve:async()=>[{address:'8.8.8.8',family:4}],requestImpl:wire.request,maxBytes});
 await assert.rejects(send(config.baseUrl),{code:'invalid_response'});
 }
});
test('seller bridge authenticates, calls read-only product service and conceals internal errors',async()=>{
 const token='fixture-dedicated-token-not-a-real-credential';let seen;
 const handler=createSellerSearchHandler({token,search:async q=>{seen=q;return {listings:[listing],unsupportedFilters:['delivery_quote']};}});
 const invoke=async auth=>{const req=Readable.from([Buffer.from(JSON.stringify({contractVersion:'1.0',category:'goods',transaction:'buy',query:'keyboard',destination:{country:'NG',area:'Lagos',street:'PRIVATE'}}))]);req.method='POST';req.url='/agentify/v1/search';req.headers={authorization:auth};const res={headersSent:false,writeHead(status){this.status=status;this.headersSent=true;},end(data){this.body=data;}};await handler(req,res);return res;};
 assert.equal((await invoke('Bearer wrong')).status,401);const result=await invoke('Bearer '+token);assert.equal(result.status,200);assert.equal(seen.limit,10);assert.equal(seen.destination.street,undefined);assert.equal(JSON.parse(result.body).listings.length,1);
});
