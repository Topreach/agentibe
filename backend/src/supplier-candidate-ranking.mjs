import {createHash} from 'node:crypto';
import {supplierRequirementMatch} from './supplier-matching.mjs';

// Diversification stays inside the indexed candidate window. It never expands
// network fan-out or claims to rotate through the entire supplier population.
export function rankSupplierCandidates(rows,request,session){
 return rows.map((row,index)=>{
  let config;try{config=typeof row.config==='string'?JSON.parse(row.config):row.config;}catch{config={};}
  config||={};
  const profile=config.capabilityProfile,rank=supplierRequirementMatch({category:request.category,price:{amount:null,currency:null,basis:'quote'},attributes:{},source:{url:config.baseUrl},agentibeSupplierProfile:profile},request);
  const location=request.scope!=='global'?0:config.supplierCountry===request.buyerCountry?String(config.supplierArea||'').normalize('NFKC').toLowerCase()===String(request.searchArea||'').normalize('NFKC').toLowerCase()?0:1:2;
  return {row,index,rank,location:Number.isInteger(row.routing_priority)?row.routing_priority:location,tie:createHash('sha256').update(String(session)+'\0'+row.id).digest('hex')};
 }).sort((a,b)=>a.location-b.location||a.rank.conflicts-b.rank.conflicts||b.rank.matched-a.rank.matched||a.rank.unconfirmed-b.rank.unconfirmed||a.tie.localeCompare(b.tie)||a.index-b.index).map(value=>value.row);
}
