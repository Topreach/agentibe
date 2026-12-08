import {runSharedServer} from './shared-server.mjs';
runSharedServer({env:{...process.env,AGENTIBE_PROCESS_ROLE:'worker'}}).catch(()=>{
 console.error('Shared Agentibe worker startup failed. Check private configuration, schema and key-ring permissions.');
 process.exitCode=1;
});
