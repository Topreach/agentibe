import {access,realpath} from 'node:fs/promises';
import {dirname,join,delimiter,resolve} from 'node:path';
export async function npmLocation({execPath=process.execPath,env=process.env,exists=async file=>{try{await access(file);return true;}catch{return false;}},canonical=realpath}={}){
 const bin=dirname(execPath);
 const candidates=[env.npm_execpath,join(bin,'node_modules/npm/bin/npm-cli.js'),join(bin,'../lib/node_modules/npm/bin/npm-cli.js'),env.APPDATA&&join(env.APPDATA,'npm/node_modules/npm/bin/npm-cli.js')].filter(Boolean);
 for(const directory of (env.PATH||env.Path||'').split(delimiter).filter(Boolean)){
  candidates.push(join(directory,'node_modules/npm/bin/npm-cli.js'));
  const launcher=join(directory,'npm');
  if(await exists(launcher)){try{const actual=await canonical(launcher);if(actual.endsWith('npm-cli.js'))candidates.push(actual);}catch{}}
 }
 for(const candidate of candidates)if(await exists(candidate))return resolve(candidate);
 throw Error('npm CLI unavailable. Install Node.js with npm and retry.');
}
