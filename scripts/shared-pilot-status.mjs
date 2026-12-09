import {parseArgs} from 'node:util';
import {readFile} from 'node:fs/promises';
import {SharedPostgres} from '../backend/src/shared/postgres.mjs';
import {inspectSharedPilot,pilotHostname} from '../backend/src/shared/pilot-readiness.mjs';
let store,client;
try{
 const {values}=parseArgs({options:{hostname:{type:'string'}}}),hostname=pilotHostname(values.hostname),url=new URL(process.env.AGENTIBE_SHARED_DATABASE_URL),local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
 store=new SharedPostgres({connectionString:url.href,max:1,ssl:local?false:{rejectUnauthorized:true,...(process.env.AGENTIBE_SHARED_CA_FILE?{ca:await readFile(process.env.AGENTIBE_SHARED_CA_FILE,'utf8')}:{})}});client=await store.pool.connect();
 console.log(JSON.stringify(await inspectSharedPilot(client,hostname),null,2));
}catch{console.error('Pilot inspection could not complete. Check the hostname and private PostgreSQL configuration. No credentials were printed and no supplier requests were made.');process.exitCode=1;}
finally{client?.release();if(store)await store.close();}
