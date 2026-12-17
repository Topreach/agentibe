import {aiOutcomeCategories,aiOutcomeSurfaces} from '../ai-telemetry.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
// Metadata-only buyer-AI outcome counters. One document per day/surface/category;
// no buyer text, quotes, images or identities are ever stored.
export class SharedAiTelemetry{
 constructor({store}){this.store=store;}
 async record(surface,category,client=this.store.pool){
  if(!aiOutcomeSurfaces.has(surface)||!aiOutcomeCategories.has(category))throw fail('Unknown AI outcome.');
  const day=new Date().toISOString().slice(0,10);
  await client.query(`INSERT INTO agentibe_shared_documents(domain,tenant_id,id,data) VALUES('ai_outcome','system',$1,jsonb_build_object('count',1,'firstAt',clock_timestamp(),'lastAt',clock_timestamp())) ON CONFLICT(domain,tenant_id,id) DO UPDATE SET data=jsonb_build_object('count',(agentibe_shared_documents.data->>'count')::bigint+1,'firstAt',agentibe_shared_documents.data->>'firstAt','lastAt',clock_timestamp()),revision=agentibe_shared_documents.revision+1,updated_at=clock_timestamp()`,[day+':'+surface+':'+category]);
 }
 async summary(){const days=(await this.store.pool.query("SELECT id,data FROM agentibe_shared_documents WHERE domain='ai_outcome' AND tenant_id='system' ORDER BY id DESC")).rows,totals={};for(const row of days){const key=row.id.slice(11);totals[key]=(totals[key]||0)+Number(row.data.count);}return {days:days.map(row=>({id:row.id,count:Number(row.data.count),firstAt:row.data.firstAt,lastAt:row.data.lastAt})),totals};}
}
