import {createHash} from 'node:crypto';
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,message)=>Object.assign(Error(message),{status});
export async function handleCliConnection(request,response,{json,body,auth,service,limit=()=>true}){
 const path=request.url?.split('?')[0];
 if(!['/v1/cli/login','/v1/cli/websites','/v1/cli/prepare','/v1/cli/bind-site','/v1/cli/logout'].includes(path))return false;
 try{
  response.setHeader('Cache-Control','no-store');
  if(!request.socket?.encrypted&&!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket?.remoteAddress))throw fail(403,'HTTPS required');
  // CLI requests do not use cookies or browser-origin credentials.
  if(request.headers.origin||request.headers['sec-fetch-site'])throw fail(403,'Use the Agentibe terminal installer');
  if(!limit(request.socket?.remoteAddress||'unknown'))throw fail(429,'Too many setup requests. Retry later.');
  if(request.method!=='POST')throw fail(405,'Use POST');
  if(!request.headers['content-type']?.startsWith('application/json'))throw fail(415,'JSON required');
  const input=await body(request),store=auth();
  if(!input||typeof input!=='object'||Array.isArray(input))throw fail(400,'JSON object required');
  store.db.exec('CREATE TABLE IF NOT EXISTS supplier_cli_sessions(token_hash TEXT PRIMARY KEY,state TEXT NOT NULL)');
  store.db.prepare('DELETE FROM supplier_cli_sessions WHERE token_hash NOT IN (SELECT token_hash FROM supplier_sessions)').run();
  if(path==='/v1/cli/login'){
   if(Object.keys(input).some(k=>!['email','password'].includes(k)))throw fail(400,'Only email and password are accepted');
   const signed=await store.enter('login',input,null,'cli:'+request.socket.remoteAddress);
   try{store.db.prepare('UPDATE supplier_sessions SET expires_at=? WHERE token_hash=?').run(store.clock()+300000,hash(signed.token));store.db.prepare('INSERT INTO supplier_cli_sessions VALUES(?,?)').run(hash(signed.token),'pending');}
   catch(error){store.logout(signed.token);throw error;}
   json(response,200,{setupToken:signed.token,expiresIn:300});return true;
  }
  const token=request.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  const user=token&&store.session(token),record=token&&store.db.prepare('SELECT state FROM supplier_cli_sessions WHERE token_hash=?').get(hash(token));
  if(!user||record?.state!=='pending')throw fail(401,'Setup sign-in expired or already used. Sign in again.');
  if(path==='/v1/cli/logout'){store.logout(token);json(response,200,{signedOut:true});return true;}
  const api=await service();
  if(path==='/v1/cli/websites'){
   const draft=api.drafts.read(user.draft_token);
   const websites=(draft?.websites||[]).slice(0,3).map(site=>{try{api.scope(user.id,site.id);return {id:site.id,url:site.url,available:true,connected:!!api.dashboard.secret(user.id,site.id)};}catch{return {id:site.id,url:site.url,available:false,reason:'Existing connector or security review requires dashboard attention'};}});
   json(response,200,{websites});return true;
  }
  if(path==='/v1/cli/prepare'){
   const view=await api.prepare(user.id,{websiteId:input.websiteId,category:input.category});json(response,200,view);return true;
  }
  if(typeof input.apiKey!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(input.apiKey))throw fail(400,'Invalid generated website credential');
  api.scope(user.id,input.websiteId);
  if(api.dashboard.secret(user.id,input.websiteId)&&input.confirmReplace!==true)throw fail(409,'This website is already connected. Disconnect it in Agentibe before reinstalling.');
  // Atomic one-time reservation precedes asynchronous acceptance and credential delivery.
  const reserved=store.db.prepare("UPDATE supplier_cli_sessions SET state='binding' WHERE token_hash=? AND state='pending'").run(hash(token));
  if(reserved.changes!==1)throw fail(409,'Setup sign-in already used');
  try{
   const issued=await api.start(user.id,input);
   if(!store.session(token))throw fail(401,'Setup sign-in expired or revoked');
   const binding=await api.pairing.claim(issued.code,input.apiKey);
   json(response,200,binding);
  }finally{store.logout(token);}
 }catch(error){const status=[400,401,403,404,405,409,415,429].includes(error.status)?error.status:400;json(response,status,{error:error.status?error.message:'Unable to complete terminal setup. Check the account and website settings.'});}
 return true;
}
