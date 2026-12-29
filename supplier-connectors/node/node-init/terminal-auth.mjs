import {emitKeypressEvents} from 'node:readline';
import {platform,release} from 'node:os';
export function environmentInfo({system=platform(),node=process.versions.node}={}){
 if(!['win32','linux','darwin'].includes(system))throw Error('This installer supports Windows, Linux and macOS');
 if(Number(node.split('.')[0])<22)throw Error('Install Node.js 22 or newer with npm');
 return {system:system==='win32'?'Windows':system==='darwin'?'macOS':'Linux',node,architecture:process.arch,kernel:release()};
}
export function hiddenPassword({input=process.stdin,output=process.stdout,prompt='Password (hidden): '}={}){
 if(!input.isTTY||typeof input.setRawMode!=='function')throw Error('Use an interactive terminal for password sign-in; piped passwords are not accepted');
 return new Promise((resolve,reject)=>{
  let password='',settled=false;const previousRaw=!!input.isRaw;
  emitKeypressEvents(input);output.write(prompt);
  const cleanup=()=>{input.removeListener('keypress',onKey);input.removeListener('end',onEnd);input.removeListener('error',onError);input.setRawMode(previousRaw);output.write('\n');};
  const finish=(error)=>{if(settled)return;settled=true;cleanup();const value=password;password='';error?reject(error):resolve(value);};
  const onEnd=()=>finish(Error('Terminal input closed'));
  const onError=()=>finish(Error('Unable to read terminal password'));
  const onKey=(text,key={})=>{if(key.ctrl&&['c','d'].includes(key.name))return finish(Error('Sign-in cancelled'));if(key.name==='return'||key.name==='enter')return finish();if(key.name==='backspace'){password=Array.from(password).slice(0,-1).join('');return;}if(key.ctrl||key.meta||!text||/[\x00-\x1f\x7f]/.test(text))return;if(Array.from(password+text).length<=128)password+=text;};
  input.on('keypress',onKey);input.once('end',onEnd);input.once('error',onError);input.setRawMode(true);input.resume();
 });
}
export async function cliRequest(server,path,input,{token,fetcher=fetch}={}){
 const response=await fetcher(server+path,{method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'Terminal setup request failed'),{status:response.status});return data;
}
export async function terminalSignIn(io,server,{passwordPrompt=hiddenPassword,factorPrompt=hiddenPassword,request=cliRequest}={}){
 console.log('Signing in to '+server);
 const email=(await io.question('Supplier company email: ')).trim();
 io.pause();let password;try{password=await passwordPrompt();}finally{io.resume();}
 let signed;try{signed=await request(server,'/v1/cli/login',{email,password,supportsTwoFactor:true});}finally{password=undefined;}
 if(signed.requiresTwoFactor){
  const challengeToken=signed.challengeToken;console.log(signed.method==='email'?(signed.emailQueued?'Check your verified company inbox for the security code.':'Email is unavailable. Use a saved recovery code.'):'Open your authenticator app, or use a saved recovery code.');
  try{for(let attempt=0;attempt<5;attempt++){io.pause();let factor;try{factor=await factorPrompt({prompt:'Security or recovery code (hidden): '});}finally{io.resume();}try{signed=await request(server,'/v1/cli/two-factor',{challengeToken,code:factor});break;}catch(error){if(error.status!==401||attempt===4)throw error;console.log('Code could not be verified. Enter a fresh code, or cancel with Ctrl+C.');}finally{factor=undefined;}}}catch(error){await request(server,'/v1/cli/two-factor',{action:'cancel',challengeToken}).catch(()=>{});throw error;}
 }
 const token=signed.setupToken;
 try{
  const {websites}=await request(server,'/v1/cli/websites',{}, {token});
  const available=websites.filter(site=>site.available&&!site.connected);
  if(!available.length)throw Error('No eligible disconnected website. Add a website or review its connection in your supplier dashboard.');
  available.forEach((site,index)=>console.log(`${index+1}. ${site.url}`));
  const choice=Number(await io.question('Website number: '));
  if(!Number.isInteger(choice)||choice<1||choice>available.length)throw Error('Choose a website from the list');
  const website=available[choice-1],category=(await io.question('Offering type (goods/services): ')).trim();
  if(!['goods','services'].includes(category))throw Error('Choose goods or services');
  const terms=await request(server,'/v1/cli/prepare',{websiteId:website.id,category},{token});
  console.log(`Website: ${terms.website}\n${terms.commissionText}\n\nAPI purpose: ${terms.authorisation.purpose}\n${terms.authorisation.consent}`);
  if((await io.question('Accept this website commission agreement? Type YES: '))!=='YES')throw Error('Commission acceptance cancelled');
  if((await io.question('Authorise the stated read-only access? Type YES: '))!=='YES')throw Error('Read-only authorisation cancelled');
  return {token,websiteId:website.id,website:terms.website,agreementFingerprint:terms.agreementFingerprint,authorisationVersion:terms.authorisation.version,confirmCommission:true,confirmApiUse:true};
 }catch(error){await request(server,'/v1/cli/logout',{}, {token}).catch(()=>{});throw error;}
}
