import {isAbsolute,resolve,relative} from 'node:path';import {realpathSync,statSync} from 'node:fs';
export const signingNames=['AGENTIBE_UPLOAD_KEYSTORE','AGENTIBE_UPLOAD_STORE_PASSWORD','AGENTIBE_UPLOAD_KEY_ALIAS','AGENTIBE_UPLOAD_KEY_PASSWORD'];
export function releaseConfiguration(env,role,repository,{realpath=realpathSync,stat=statSync}={}){
 if(!['buyer','seller'].includes(role))throw Error('Choose buyer or seller.');
 const missing=signingNames.filter(name=>typeof env[name]!=='string'||!env[name].trim());if(missing.length)throw Error('Configure '+missing.join(', ')+'.');
 if(!isAbsolute(env.AGENTIBE_UPLOAD_KEYSTORE))throw Error('Use an absolute upload-keystore path.');
 let path;try{path=realpath(env.AGENTIBE_UPLOAD_KEYSTORE);if(!stat(path).isFile())throw Error();}catch{throw Error('Upload keystore is not a readable file.');}
 const inside=relative(realpath(repository),path);if(!inside.startsWith('..')&&!isAbsolute(inside))throw Error('Keep upload keys outside the repository.');
 for(const name of signingNames)if(env[name].includes('\0'))throw Error('Invalid signing setting: '+name);
 return {role,keystore:path,testSigned:env.AGENTIBE_RELEASE_TEST_SIGNING==='1',applicationId:'com.agentibe.'+role+(env.AGENTIBE_RELEASE_TEST_SIGNING==='1'?'.releasecheck':'')};
}
