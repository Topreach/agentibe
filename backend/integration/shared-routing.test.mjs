import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {migrateSharedSchema} from '../src/shared/schema.mjs';
import {SharedRegistry} from '../src/shared/registry.mjs';
if(!process.env.AGENTIBE_TEST_PG_URL)throw Error('Isolated PostgreSQL required.');
const target=new URL(process.env.AGENTIBE_TEST_PG_URL);
if(!['localhost','127.0.0.1','[::1]'].includes(target.hostname)||Number(target.port)<10000||Number(target.port)>60000||! /^-c search_path=agentibe_test_run_[a-f0-9]{32}$/.test(target.searchParams.get('options')||''))throw Error('Use the isolated run-shared runner on a loopback high port.');
const store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
test.before(()=>migrateSharedSchema(store));test.after(()=>store.close());
const request={category:'goods',transaction:'buy',scope:'global',buyerCountry:'BH',searchArea:'Manama',searchPhrase:'unclassified request',quantity:1,mode:'Retail'};
async function seed(rows){
 await store.transaction(async client=>{
  for(const row of rows){
   await client.query('INSERT INTO agentibe_supplier_accounts(id,data) VALUES($1,$2)',[row.id,{}]);
   await client.query("INSERT INTO agentibe_supplier_connections(id,supplier_id,website_id,account_website_id,enabled,revision,generation,config,approved_by,evidence) VALUES($1,$1,'website','primary',true,'routing-test',$2,$3,'synthetic','routing-test')",[row.id,randomUUID(),{id:row.id,categories:['goods']}]);
   await client.query('INSERT INTO agentibe_supplier_routing(connection_id,category,group_id,country,area,enabled) VALUES($1,$2,$3,$4,$5,true)',[row.id,'goods',row.group,row.country,row.area||'other']);
   if(row.paused)await client.query("INSERT INTO agentibe_connection_health(id,revision,state,code,failures,observed_at,paused_until) VALUES($1,'routing-test','unavailable','timeout',1,clock_timestamp(),clock_timestamp()+interval '10 minutes')",[row.id]);
  }
 });
}
const candidates=query=>SharedRegistry.prototype.candidates.call({store},query);

test('unclassified global routing is valid SQL and retains local priority',async()=>{
 const prefix=randomUUID();await seed([{id:'a-'+prefix,group:'phones',country:'US'},{id:'z-'+prefix,group:'phones',country:'BH',area:'manama'}]);
 const result=await candidates(request);assert.equal(result.rows[0].id,'z-'+prefix);assert.equal(result.rows.length,2);
});

test('grouped global routing retains location rank after merging groups',async()=>{
 const prefix=randomUUID();await seed([{id:'a-'+prefix,group:'office_chairs',country:'US'},{id:'z-'+prefix,group:'office_chairs',country:'BH',area:'manama'}]);
 const result=await candidates({...request,productGroupIds:['office_chairs']});assert.equal(result.rows.length,2);assert.equal(result.rows[0].id,'z-'+prefix);
});

test('paused connections do not consume the bounded routing window',async()=>{
 const prefix=randomUUID();await seed(Array.from({length:105},(_,i)=>({id:prefix+'-'+String(i).padStart(3,'0'),group:'laptops',country:'NG',paused:i<100})));
 const result=await candidates({...request,scope:'foreign',supplierCountry:'NG',productGroupIds:['laptops']});assert.equal(result.rows.length,5);assert.ok(result.rows.every(row=>Number(row.id.slice(-3))>=100));
});
