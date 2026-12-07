import {writeFileSync,appendFileSync} from 'node:fs';import {join} from 'node:path';
const role=process.argv[2];if(!['buyer','seller'].includes(role)||!process.env.RUNNER_TEMP||!process.env.GITHUB_ENV)throw Error('Run only in the protected Android release workflow.');
const raw=process.env.AGENTIBE_UPLOAD_KEYSTORE_BASE64?.replace(/\s/g,'');if(!raw||raw.length>2*1024*1024||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))throw Error('Configure this role’s upload keystore secret.');
for(const name of ['AGENTIBE_UPLOAD_STORE_PASSWORD','AGENTIBE_UPLOAD_KEY_ALIAS','AGENTIBE_UPLOAD_KEY_PASSWORD'])if(!process.env[name])throw Error('Configure '+name+'.');
const data=Buffer.from(raw,'base64');if(data.toString('base64')!==raw)throw Error('Upload keystore secret is not valid base64.');
const file=join(process.env.RUNNER_TEMP,'agentibe-'+role+'-upload.p12');writeFileSync(file,data,{mode:0o600,flag:'wx'});appendFileSync(process.env.GITHUB_ENV,'AGENTIBE_UPLOAD_KEYSTORE='+file+'\n');console.log('Temporary upload keystore prepared; key contents are not logged.');
