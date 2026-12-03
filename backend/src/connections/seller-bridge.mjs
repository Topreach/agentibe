import {normalizeServiceDemand} from '../service-demand.mjs';
import { timingSafeEqual } from 'node:crypto';
import { validateListing } from '../engine.mjs';

/** Mount behind the seller's HTTPS gateway. search() delegates to their real product service. */
export function createSellerSearchHandler({ token, search }) {
  if(typeof token!=='string'||Buffer.byteLength(token)<32||typeof search!=='function')throw new Error('A dedicated supplier token and product-search function are required');
  const expected=Buffer.from('Bearer '+token);
  return async function handler(req,res) {
    const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
    if(req.method!=='POST'||req.url!=='/agentify/v1/search'){reply(404,{error:'not_found'});return;}
    const presented=Buffer.from(String(req.headers.authorization||''));
    if(presented.length!==expected.length||!timingSafeEqual(presented,expected)){reply(401,{error:'unauthorized'});return;}
    try {
      const chunks=[];let bytes=0;
      for await(const chunk of req){bytes+=chunk.length;if(bytes>64000){reply(413,{error:'request_too_large'});return;}chunks.push(chunk);}
      let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{reply(400,{error:'invalid_json'});return;}
      if(body.contractVersion!=='1.0'||!['goods','vehicle','property','land','services'].includes(body.category)||!['buy','rent','lease'].includes(body.transaction)||typeof body.query!=='string'||!body.query.trim()||body.query.length>500){reply(400,{error:'invalid_search'});return;}
      let serviceBrief;try{serviceBrief=normalizeServiceDemand({category:body.category,searchPhrase:body.query,serviceBrief:body.serviceBrief}).serviceBrief;}catch{reply(400,{error:'invalid_service_brief'});return;}
      // Pass a restricted read-only context, never req, headers, credentials or arbitrary URLs.
      const result=await search({category:body.category,transaction:body.transaction,query:body.query,...(body.category==='services'?{serviceBrief}:{}),quantity:typeof body.quantity==='number'&&Number.isFinite(body.quantity)&&body.quantity>0?body.quantity:null,mode:['Retail','Wholesale','Single product'].includes(body.mode)?body.mode:null,destination:body.destination&&typeof body.destination==='object'?{country:body.destination.country,area:body.destination.area}:null,hardConstraints:Array.isArray(body.hardConstraints)?body.hardConstraints.slice(0,40):[],limit:10,cursor:null});
      if(!Array.isArray(result?.listings)||result.listings.length>100)throw new Error('Invalid seller search result');
      const listings=result.listings.map(validateListing);
      if(listings.some(item=>item.category!==body.category||item.transaction!==body.transaction))throw new Error('Mismatched result');
      reply(200,{contractVersion:'1.0',listings,page:{hasMore:result.hasMore===true},unsupportedFilters:Array.isArray(result.unsupportedFilters)?result.unsupportedFilters:[]});
    }catch{if(!res.headersSent)reply(500,{error:'supplier_search_failed'});else res.end();}
  };
}
