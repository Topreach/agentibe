#!/usr/bin/env node
import {readFile,writeFile,mkdir,access,unlink,realpath} from 'node:fs/promises';
import {resolve,relative,isAbsolute,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const exists=async p=>{try{await access(p);return true;}catch{return false;}};
export async function initialise(root,{dryRun=false,framework}={}){
 root=await realpath(resolve(root));const pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
 if(await exists(resolve(root,'.agentibe-install.json')))throw Error('Already initialised; existing files were not changed');
 const deps={...pkg.dependencies,...pkg.devDependencies};framework=framework||(deps.next?'next':deps.express?'express':'node');
 if(!['next','express','node'].includes(framework))throw Error('Unsupported framework');
 let route='agentibe-server.mjs';
 if(framework==='next'){const app=await exists(resolve(root,'src/app'))?'src/app':await exists(resolve(root,'app'))?'app':null;if(!app)throw Error('Next App Router required; Pages Router is not supported yet');route=app+'/agentibe/v2/[operation]/route.js';}
 const shared="import {createAgentibeHandler,createFileSource,readConnectorConfig} from '@agentibe/plugin';\nimport {resolve} from 'node:path';\nconst config=readConnectorConfig();\nconst source=createFileSource(resolve(process.cwd(),'agentibe-catalogue.json'),{siteId:config.siteId,website:config.website});\nconst connector=createAgentibeHandler({...config,source});\n";
 const files={'.env.agentibe.example':'AGENTIBE_SITE_ID=\nAGENTIBE_API_KEY=\nAGENTIBE_WEBSITE=\n', 'agentibe-catalogue.json':JSON.stringify({observedAt:null,offers:[],policies:[]},null,2)+'\n'};
 if(framework==='next')files[route]=shared+"export const runtime='nodejs';\nexport const dynamic='force-dynamic';\nexport const GET=connector.GET;\nexport const POST=connector.POST;\n";
 else files[route]=shared+"import {createServer} from 'node:http';\nimport {createNodeMiddleware} from '@agentibe/plugin/node';\nconst port=Number(process.env.AGENTIBE_PORT||4081);\ncreateServer(createNodeMiddleware(connector)).listen(port,'127.0.0.1');\n";
 files['AGENTIBE-SETUP.md']='# Agentibe connector\n\nThe install command pairs this website with the account you approved in Agentibe, installs the bundled runtime and saves server-only credentials in .env.agentibe. Keep that file private. Deploy/restart Next.js after setup. Node/Express can run the separate loopback connector server behind the website HTTPS gateway; the installer does not rewrite an unknown Express app. Run doctor for a local sample test, then use Agentibe to test the deployed website. Use update from a new trusted bundle and restart/test. Use uninstall to revoke access and remove unchanged connector files; changed catalogue data is preserved. No supplier activation or payment tracking is granted by installation.\n';
 for(const name of Object.keys(files)){const target=resolve(root,name);if(isAbsolute(relative(root,target))||relative(root,target).startsWith('..')||await exists(target))throw Error('Conflicting file: '+name);let parent=dirname(target);while(!await exists(parent))parent=dirname(parent);const real=await realpath(parent);if(isAbsolute(relative(root,real))||relative(root,real).startsWith('..'))throw Error('Project directory link escapes its root');}
 const plan={framework,files:Object.keys(files),status:'local_pilot_not_connected'};
 if(dryRun)return plan;
 const written=[];try{for(const [name,data]of Object.entries(files)){const path=resolve(root,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,data,{flag:'wx'});written.push(path);}await writeFile(resolve(root,'.agentibe-install.json'),JSON.stringify(plan,null,2),{flag:'wx'});return plan;}catch(error){for(const path of written.reverse())await unlink(path);throw error;}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){try{const args=process.argv.slice(2);if(args.some(a=>a.startsWith('--key')))throw Error('Do not supply credentials in command arguments');if(['install','doctor','update','uninstall'].includes(args[0])){await (await import('./lifecycle.mjs')).runCommand(args);}else{const allowed=args.filter(a=>a!=='--dry-run');if(allowed.length>1||allowed.some(a=>a.startsWith('--')))throw Error('Use install, doctor, update or uninstall');const result=await initialise(allowed[0]||process.cwd(),{dryRun:args.includes('--dry-run')});console.log(JSON.stringify(result,null,2));}}catch(error){console.error(error.message);process.exitCode=1;}}
