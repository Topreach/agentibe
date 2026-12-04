import {apiTarget} from './policy.mjs';
export function createTransport({http,role,origin,localOrigin}){return async function request(input,init={}){
 const url=apiTarget(typeof input==='string'?input:input.url,{role,origin,localOrigin});
 if(init.signal?.aborted)throw new DOMException('Aborted','AbortError');
 const headers=Object.fromEntries(new Headers(init.headers||{}));headers.Origin=origin;headers['X-Agentibe-Mobile']=role;
 const method=(init.method||'GET').toUpperCase();if(!['GET','POST'].includes(method))throw Error('Unsupported app request method.');
 let data;if(init.body!==undefined){if(typeof init.body!=='string')throw Error('App requests must use JSON.');data=JSON.parse(init.body);}
 const pending=http.request({url,method,headers,data,connectTimeout:15000,readTimeout:60000,disableRedirects:true,responseType:url.includes('/api/offer-image')||url.includes('/api/supplier-test-image')?'arraybuffer':'json'});
 const result=init.signal?await new Promise((resolve,reject)=>{const abort=()=>{init.signal.removeEventListener('abort',abort);reject(new DOMException('Aborted','AbortError'));};init.signal.addEventListener('abort',abort,{once:true});pending.then(value=>{init.signal.removeEventListener('abort',abort);resolve(value);},error=>{init.signal.removeEventListener('abort',abort);reject(error);});if(init.signal.aborted)abort();}):await pending;
 if(init.signal?.aborted)throw new DOMException('Aborted','AbortError');
 if(result.url&&new URL(result.url).origin!==origin)throw Error('Unexpected API response origin.');
 if(result.status>=300&&result.status<400)throw Error('Unexpected API redirect.');
 const cleanHeaders=new Headers();for(const [key,value]of Object.entries(result.headers||{})){if(!['set-cookie','set-cookie2'].includes(key.toLowerCase()))cleanHeaders.set(key,String(value));}
 const binary=typeof result.data==='string'&&/^(image\/)/i.test(cleanHeaders.get('content-type')||'');
 const body=binary?Uint8Array.from(atob(result.data),c=>c.charCodeAt(0)):JSON.stringify(result.data);
 return new Response(body,{status:result.status,headers:cleanHeaders});
};}
