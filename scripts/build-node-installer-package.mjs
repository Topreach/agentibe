import {readFile,mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,join} from 'node:path';
import {packageZip} from './build-role-packages.mjs';
import {inspectZip,secretFindings} from './release-security.mjs';
import {npmLocation} from '../supplier-connectors/node/node-init/npm-location.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),source=join(root,'supplier-connectors/node');
await mkdir(join(root,'work'),{recursive:true});const temporary=await mkdtemp(join(root,'work/node-installer-package-')),npm=await npmLocation();
async function pack(directory){
 const report=JSON.parse(execFileSync(process.execPath,[npm,'pack','--ignore-scripts','--json','--pack-destination',temporary],{cwd:join(source,directory),encoding:'utf8',stdio:['ignore','pipe','pipe']}))[0];
 if(!/^agentibe-(?:init|plugin)-\d+\.\d+\.\d+\.tgz$/.test(report.filename))throw Error('Unexpected connector package name.');return {name:report.filename,data:await readFile(join(temporary,report.filename))};
}
const runtime=await pack('node-connector'),initializer=await pack('node-init'),runtimePackage=JSON.parse(await readFile(join(source,'node-connector/package.json'),'utf8')),initializerPackage=JSON.parse(await readFile(join(source,'node-init/package.json'),'utf8'));
const files=['node-init/cli.mjs','node-init/lifecycle.mjs','node-init/npm-location.mjs','node-init/package.json','node-init/README.md','node-init/terminal-auth.mjs','node-connector/index.mjs','node-connector/node.mjs','node-connector/package.json','node-connector/README.md','node-connector/test/connector.test.mjs','node-connector/test/lifecycle.test.mjs','README.md'];
const entries=await Promise.all(files.map(async name=>({name,data:await readFile(join(source,name))})));
const release={version:runtimePackage.version,runtimeFile:runtime.name,sha256:createHash('sha256').update(runtime.data).digest('hex'),installerVersion:initializerPackage.version};
entries.push({name:'release.json',data:Buffer.from(JSON.stringify(release,null,2)+'\n')},runtime,initializer);
const findings=entries.flatMap(entry=>secretFindings(entry.data,entry.name));if(findings.length)throw Error('Credential-like content blocks the connector bundle.');
const bytes=packageZip(entries);inspectZip(bytes,{label:'Agentibe node connector'});const output=join(root,'public/downloads/agentibe-node-connector.zip');await writeFile(output,bytes);
console.log(JSON.stringify({file:output,installerVersion:release.installerVersion,runtimeVersion:release.version,sha256:createHash('sha256').update(bytes).digest('hex'),publishedToNpm:false}));
