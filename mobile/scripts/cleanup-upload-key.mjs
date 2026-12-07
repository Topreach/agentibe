import {rmSync} from 'node:fs';import {join,isAbsolute} from 'node:path';
const role=process.env.AGENTIBE_RELEASE_ROLE,root=process.env.RUNNER_TEMP;
if(['buyer','seller'].includes(role)&&root&&isAbsolute(root))rmSync(join(root,'agentibe-'+role+'-upload.p12'),{force:true});
