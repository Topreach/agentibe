import http from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {searchOffers,lookupOffer,readPolicies,readKnowledge} from './catalogue-mapping.mjs';
const token=process.env.AGENTIBE_SEARCH_TOKEN;
if(!token||Buffer.byteLength(token)<32)throw Error('Provision a dedicated search-only token of at least 32 random bytes.');
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
export const server=http.createServer(async(req,res)=>{
 const presented=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+token);
 if(presented.length!==expected.length||!timingSafeEqual(presented,expected))return send(res,401,{error:'Unauthorised'});
 try{const path=new URL(req.url,'http://localhost').pathname;let fn;
 if(req.method==='POST'&&path==='/agentibe/v2/search')fn=searchOffers;
 else if(req.method==='POST'&&path==='/agentibe/v2/offer-lookup')fn=lookupOffer;
 else if(req.method==='GET'&&path==='/agentibe/v2/knowledge')return send(res,200,await readKnowledge());
 else if(req.method==='GET'&&path==='/agentibe/v2/policies')return send(res,200,await readPolicies());
 else return send(res,404,{error:'Unsupported route'});
 if(!req.headers['content-type']?.startsWith('application/json'))return send(res,415,{error:'JSON required'});
 let size=0;const parts=[];for await(const chunk of req){size+=chunk.length;if(size>16000){send(res,413,{error:'Request too large'});return;}parts.push(chunk);}
 let input;try{input=JSON.parse(Buffer.concat(parts).toString());}catch{return send(res,400,{error:'Invalid JSON'});}
 send(res,200,await fn(input));
 }catch{send(res,503,{error:'Supplier catalogue mapping is not ready. Contact the website developer.'});}
});
server.requestTimeout=10000;server.headersTimeout=10000;
const port=Number(process.env.PORT||4081);if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');
server.listen(port,'127.0.0.1',()=>console.log('Adapter template listening behind the supplier HTTPS gateway.'));
