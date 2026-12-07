import {setTimeout as delay} from 'node:timers/promises';
import {defaultRecommendations} from './dev-server.mjs';
import {SharedPostgres} from '../backend/src/shared/postgres.mjs';
import {createSharedServices} from '../backend/src/shared/services.mjs';
import {readSharedKeyRing} from '../backend/src/shared/mail-configuration.mjs';
const once=process.argv.slice(2).includes('--once');if(process.argv.slice(2).some(arg=>arg!=='--once'))throw Error('Use --once or no arguments.');
let store,service;const stop=new AbortController();for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop.abort());
try{if(process.env.AGENTIBE_SHARED_DATABASE_URL){const url=new URL(process.env.AGENTIBE_SHARED_DATABASE_URL),local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);store=new SharedPostgres({connectionString:url.href,...(!local?{ssl:{rejectUnauthorized:true}}:{})});const services=await createSharedServices({store,keyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_CREDENTIAL_KEYRING_FILE),pushKeyRing:await readSharedKeyRing(process.env.AGENTIBE_SHARED_PUSH_KEYRING_FILE),publicOrigin:process.env.AGENTIBE_PUBLIC_ORIGIN});service=services.recommendations;}else service=await defaultRecommendations();
 do{try{const result=await service.runBatch({batchSize:5});console.log(JSON.stringify({recommendationBatch:result.processed}));if(once)break;await delay(result.processed?1000:30000,undefined,{signal:stop.signal});}catch(error){if(stop.signal.aborted)break;if(once)throw error;console.error('Recommendation worker temporarily unavailable. Retrying.');await delay(30000,undefined,{signal:stop.signal}).catch(()=>{});}}while(!stop.signal.aborted);
}finally{await store?.close();}
