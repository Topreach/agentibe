import {createChatbotSource} from '../../supplier-connectors/node/node-connector/chatbot-source.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {graphProducts,universalOffers,sandboxSecret} from './methods.mjs';
import {normaliseUniversalOffer} from '../../backend/src/connections/extended-drivers.mjs';
import {createAgentibeHandler} from '../../supplier-connectors/node/node-connector/index.mjs';
import {createNodeMiddleware} from '../../supplier-connectors/node/node-connector/node.mjs';

// Public WooCommerce Store API-shaped fixture; no real stock, orders or payments.
export const sellerOrigin='https://ecommerce.sandbox.example.com';
export function products(){return [
 {id:101,name:'SANDBOX smartphone blue',slug:'phone-blue',price:'2500'},
 {id:102,name:'SANDBOX smartphone black',slug:'phone-black',price:'2900'}
].map(p=>({...p,description:'<p>Fictional smartphone with 8 GB RAM and 128 GB storage. Supplier-declared new condition. Quality and warranty require confirmation.</p>',type:'simple',permalink:sellerOrigin+'/products/'+p.slug,sku:'SANDBOX-'+p.id,
 prices:{price:p.price,currency_minor_unit:2,currency_code:'BHD'},is_in_stock:true,is_purchasable:false,
 images:[{src:sellerOrigin+'/media/electronics.jpg',alt:'Sandbox electronics catalogue photograph'},{src:sellerOrigin+'/media/alternate.jpg',alt:'Sandbox alternate catalogue photograph'}]}));}
export function createEcommerceSandbox({method='woocommerce',connectionId='sandbox-ecommerce',fault={}}={}){
 const offers=()=>universalOffers(products(),connectionId);
 const source={search:async()=>({contract_version:'2.0-draft',offers:offers(),coverage:{has_more:false},unsupported_filters:['delivery_quote']})};
 const chatbotSource=createChatbotSource({website:sellerOrigin,
  findCandidates:async({query})=>{if(fault.chatbotMalformed)return {answer:'Invented stock and prices'};return {offerIds:products().filter(p=>query.toLowerCase().split(/\s+/).some(w=>p.name.toLowerCase().includes(w))).map(p=>String(p.id)),hasMore:false};},
  catalogue:{lookup:async({offer_id})=>{const offer=offers().find(o=>o.offer_id===offer_id);if(!offer)throw Object.assign(Error('Missing'),{status:404});return offer;}}
 });
 const chatbot=createNodeMiddleware(createAgentibeHandler({siteId:connectionId,apiKey:sandboxSecret,source:chatbotSource}));
 const node=createNodeMiddleware(createAgentibeHandler({siteId:connectionId,apiKey:sandboxSecret,source}));
 return createServer(async(req,res)=>{
 const url=new URL(req.url,'http://local');
 const send=(status,type,data)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:data);};
 if(fault.unavailable)return send(503,'application/json','{"error":"sandbox_supplier_unavailable"}');
 if(method==='chatbot-api'&&url.pathname.startsWith('/agentibe/v2/'))return chatbot(req,res);
 if(method==='node-connector'&&url.pathname.startsWith('/agentibe/v2/'))return node(req,res);
 if(req.method==='POST'&&['/graphql','/api/2026-10/graphql.json','/search','/agentibe/v2/search'].includes(url.pathname)){
  let size=0;for await(const chunk of req){size+=chunk.length;if(size>16384)return send(413,'application/json','{}');}
  if(method!=='woocommerce'&&req.headers.authorization!=='Bearer '+sandboxSecret&&req.headers['shopify-storefront-private-token']!==sandboxSecret)return send(401,'application/json','{}');
  if(method==='custom-api')return send(200,'application/json',JSON.stringify({listings:offers().map(o=>normaliseUniversalOffer(o,{id:connectionId,name:'SANDBOX ecommerce seller',categories:['goods'],baseUrl:sellerOrigin,supplierCountry:'BH',supplierArea:'Manama',mediaDisplayApproved:true},new Date().toISOString()))}));
  if(method==='universal-api')return send(200,'application/json',JSON.stringify({contract_version:'2.0-draft',offers:offers(),coverage:{has_more:false}}));
  return send(200,'application/json',JSON.stringify(graphProducts(method,products())));
 }
 if(!['GET','HEAD'].includes(req.method))return send(405,'application/json',JSON.stringify({error:'sandbox_read_only'}));
 try{
  if(url.pathname.startsWith('/media/')){
   if(fault.imagesUnavailable)return send(404,'text/plain','Sandbox image missing');
   const file={'/media/electronics.jpg':'buyer-electronics.jpg','/media/alternate.jpg':'buyer-home.jpg'}[url.pathname];
   if(!file)return send(404,'text/plain','Not found');
   return send(200,'image/jpeg',await readFile(new URL('../../public/'+file,import.meta.url)));
  }
  if(url.pathname==='/wp-json/wc/store/v1/products'){
   const query=(url.searchParams.get('search')||'').toLowerCase();
   return send(200,'application/json',JSON.stringify(products().filter(p=>p.name.toLowerCase().includes(query))));
  }
  if(url.pathname==='/'||products().some(p=>'/products/'+p.slug===url.pathname))return send(200,'text/html; charset=utf-8','<!doctype html><html lang="en"><meta charset="utf-8"><title>Agentibe sandbox shop</title><h1>Agentibe fictional ecommerce sandbox</h1><p>Testing only. Generic catalogue pictures, synthetic BHD prices. No real inventory, checkout or payments.</p>'+products().map(p=>`<article><h2>${p.name}</h2><p>${Number(p.price)/100} BHD · synthetic</p><img src="/media/electronics.jpg" width="300" alt="Sandbox electronics catalogue photograph"></article>`).join('')+'</html>');
  send(404,'text/plain','Not found');
 }catch{send(500,'text/plain','Sandbox error');}
});}
