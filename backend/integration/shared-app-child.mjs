import {createHash} from 'node:crypto';
import {SharedPostgres} from '../src/shared/postgres.mjs';
import {createSharedServices} from '../src/shared/services.mjs';
import {createPreviewServer} from '../../scripts/dev-server.mjs';
let server,store;
async function stop(){if(server)await new Promise(resolve=>server.close(resolve));if(store)await store.close();process.exit(0);}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop().catch(()=>process.exit(1)));process.once('disconnect',()=>stop().catch(()=>process.exit(1)));
process.once('message',async input=>{
 try{
  if(input.type!=='start')throw Error();store=new SharedPostgres({connectionString:process.env.AGENTIBE_TEST_PG_URL});
  const keyRing={current:input.keyRing.current,keys:Object.fromEntries(Object.entries(input.keyRing.keys).map(([kid,key])=>[kid,Buffer.from(key,'base64')]))};
  const services=await createSharedServices({store,keyRing,publicOrigin:'https://agentibe.example',http:async(url,options)=>{
   const header=new Headers(options.headers).get('authorization')||'';
   if(new URL(url).origin!==input.supplierOrigin||createHash('sha256').update(header).digest('hex')!==input.authorizationHash)throw Object.assign(Error('Fixture access denied'),{code:'unauthorized'});
   return {headers:{},data:{listings:[{id:'chair',category:'goods',transaction:'buy',title:'Office chair',identity:{productId:'sku-chair',variantId:'variant-black'},supplier:{id:'fixture',country:'NG',area:'Lagos'},price:{amount:100,currency:'USD',basis:'per_unit',additionalCosts:'unknown'},source:{url:input.supplierOrigin+'/chair',retrievedAt:new Date().toISOString()},attributes:{stock:{value:true,status:'supplier_claim',sourceUrl:input.supplierOrigin+'/chair'}},media:[]}],unsupportedFilters:['delivery_quote']}};
  }});
  server=createPreviewServer({...services.handlerOptions,offerAnswer:async()=>({reply:'Fixture supplier evidence only.',evidence:[]})});
  server.listen(0,'127.0.0.1',()=>process.send({type:'ready',port:server.address().port}));
 }catch{process.send?.({type:'error',code:'fixture_start_failed'});await store?.close();process.exitCode=1;process.disconnect?.();}
});
