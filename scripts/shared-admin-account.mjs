import {parseArgs} from 'node:util';
import {readFile} from 'node:fs/promises';
import {SharedPostgres} from '../backend/src/shared/postgres.mjs';
import {SharedAdminAuth} from '../backend/src/shared/admin-auth.mjs';
import {requireSharedSchema} from '../backend/src/shared/schema.mjs';
import {readSharedKeyRing} from '../backend/src/shared/mail-configuration.mjs';
import {hiddenPassword} from '../supplier-connectors/node/node-init/terminal-auth.mjs';
let store;
try{
 const {positionals,values}=parseArgs({allowPositionals:true,options:{role:{type:'string',default:'operations'}}});
 if(positionals.length!==1||!process.stdin.isTTY||!process.stdout.isTTY)throw Error('Run interactively: node scripts/shared-admin-account.mjs admin@example.com --role=operations');
 const connectionString=process.env.AGENTIBE_SHARED_DATABASE_URL,url=new URL(connectionString),local=['localhost','127.0.0.1','[::1]'].includes(url.hostname),ssl=local?false:{rejectUnauthorized:true,...(process.env.AGENTIBE_SHARED_CA_FILE?{ca:await readFile(process.env.AGENTIBE_SHARED_CA_FILE,'utf8')}:{})};
 store=new SharedPostgres({connectionString,ssl});await requireSharedSchema(store);const auth=new SharedAdminAuth({store,keyRing:await readSharedKeyRing((process.env.AGENTIBE_SHARED_ADMIN_KEYRING_FILE||process.env.AGENTIBE_SHARED_KEYRING_FILE))});
 console.log('Choose a private administrator password (15–128 characters).');const password=await hiddenPassword();console.log('Confirm the administrator password.');const confirmation=await hiddenPassword();if(password!==confirmation)throw Error('Passwords do not match.');
 const user=await auth.create(positionals[0],password,values.role);console.log('Private shared administrator created ('+user.operatorRole+'). Authenticator enrollment is mandatory. No session was issued.');
}catch(error){console.error(error.status?error.message:'Shared administrator provisioning could not complete. Check the interactive command, private key ring and database configuration.');process.exitCode=1;}
finally{process.stdin.pause();if(store)await store.close();}
