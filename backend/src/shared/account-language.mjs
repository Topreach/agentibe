import {cookieValue} from '../role-access.mjs';
const fail=(message,status=400)=>Object.assign(Error(message),{status});
export class SharedAccountLanguage{
 constructor({store,buyers,suppliers,publicOrigin}){Object.assign(this,{store,buyers,suppliers,publicOrigin});}
 async handle(request,response,{json,body}){
  const url=new URL(request.url,this.publicOrigin);if(url.pathname!=='/api/account-language')return false;
  try{
   const role=url.searchParams.get('role');if(!['buyer','supplier'].includes(role))throw fail('Choose Buyer or Supplier.');
   if(request.headers['sec-fetch-site']==='cross-site'||request.headers.origin&&request.headers.origin!==this.publicOrigin)throw fail('Same-origin request required.',403);
   const auth=role==='buyer'?this.buyers:this.suppliers,user=await auth.session(cookieValue(request,'agentibe_'+role+'_session'));if(!user)throw fail('Sign in to save your language.',401);
   if(request.method==='GET'){const row=(await this.store.pool.query("SELECT data FROM agentibe_shared_documents WHERE domain='account_language' AND tenant_id=$1 AND id='preference'",[user.id])).rows[0];json(response,200,{language:['en','ar'].includes(row?.data?.language)?row.data.language:null});return true;}
   if(request.method!=='POST'||request.headers.origin!==this.publicOrigin||!request.headers['content-type']?.startsWith('application/json'))throw fail('Use a same-origin JSON POST.',403);
   const input=await body(request,1024);if(!input||!['en','ar'].includes(input.language))throw fail('Choose English or Arabic.');
   await auth.limit('language:'+user.id,'language:'+user.id);
   await this.store.transaction(async client=>{const current=await auth.user(user.id,{client,lock:true});if(!current)throw fail('Sign in to save your language.',401);return this.store.put('account_language',user.id,'preference',{language:input.language,role},{client});});
   json(response,200,{language:input.language});
  }catch(error){json(response,error.status||503,{error:error.status?error.message:'Language preference could not be saved.'});}return true;
 }
}
