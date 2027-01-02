import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {packageZip} from './build-role-packages.mjs';
import {inspectZip,secretFindings} from './release-security.mjs';
const entries=[];
for(const [name,path]of [
 ['index.mjs','supplier-connectors/node/node-connector/index.mjs'],['node.mjs','supplier-connectors/node/node-connector/node.mjs'],['chatbot-source.mjs','supplier-connectors/node/node-connector/chatbot-source.mjs'],
 ['server.mjs','supplier-adapters/chatbot/server.mjs'],['business-source.mjs','supplier-adapters/chatbot/business-source.mjs'],['README.md','supplier-adapters/chatbot/README.md'],['DEVELOPER.md','supplier-adapters/chatbot/DEVELOPER.md'],['agentibe-adapter-contract.json','public/downloads/agentibe-adapter-contract.json']
]){const data=await readFile(new URL('../'+path,import.meta.url));if(secretFindings(data,name).length)throw Error('Source-secret check failed.');entries.push({name,data});}
const bytes=packageZip(entries);inspectZip(bytes,{label:'Agentibe chatbot bridge'});
await mkdir(new URL('../public/downloads/',import.meta.url),{recursive:true});
await writeFile(new URL('../public/downloads/agentibe-chatbot-bridge.zip',import.meta.url),bytes);
await writeFile(new URL('../public/downloads/agentibe-method-chatbot_api.zip',import.meta.url),bytes);
console.log('Built chatbot bridge: 8 files including developer handoff; developer mapping required; no provider contacted.');
