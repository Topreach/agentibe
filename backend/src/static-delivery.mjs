import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
const compress=promisify(gzip),cache=new Map(),pending=new Map();
const maximumBytes=8*1024*1024,maximumEntries=32;let cacheBytes=0;
export async function loadStaticAsset(url){
 const key=String(url),info=await stat(url),signature=info.mtimeMs+':'+info.ctimeMs+':'+info.size;
 const existing=cache.get(key);if(existing?.signature===signature){cache.delete(key);cache.set(key,existing);return existing;}
 const requestKey=key+':'+signature;if(pending.has(requestKey))return pending.get(requestKey);
 const job=(async()=>{const data=await readFile(url),record={data,signature,etag:'"'+createHash('sha256').update(data).digest('hex')+'"'};
  if(data.length<=1024*1024){const prior=cache.get(key);if(prior){cacheBytes-=prior.data.length;cache.delete(key);}cache.set(key,record);cacheBytes+=data.length;while(cache.size>maximumEntries||cacheBytes>maximumBytes){const oldest=cache.keys().next().value;cacheBytes-=cache.get(oldest).data.length;cache.delete(oldest);}}
  return record;})();pending.set(requestKey,job);try{return await job;}finally{pending.delete(requestKey);}
}
export function acceptsGzip(value=''){
 const entries=new Map(String(value).toLowerCase().split(',').map(part=>{const [name,...parameters]=part.trim().split(';');const q=parameters.find(p=>p.trim().startsWith('q='));const weight=q?Number(q.trim().slice(2)):1;return [name,Number.isFinite(weight)&&weight>=0&&weight<=1?weight:0];}));
 return (entries.get('gzip')??entries.get('*')??0)>0;
}
export async function sendStaticAsset(request,response,record,headers,{publicAsset=false}={}){
 const own={...headers},compressible=/^(text\/|application\/(json|manifest\+json))/.test(own['Content-Type']||'')||(own['Content-Type']||'').startsWith('image/svg+xml');
 const zipped=compressible&&record.data.length>=1024&&acceptsGzip(request.headers?.['accept-encoding']);
 if(compressible)own.Vary='Accept-Encoding';
 let bytes=record.data;
 if(zipped){record.gzip||=compress(record.data,{level:6}).catch(error=>{record.gzip=null;throw error;});bytes=await record.gzip;own['Content-Encoding']='gzip';}
 if(publicAsset){own['Cache-Control']=/^image\//.test(own['Content-Type']||'')?'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400':'public, max-age=0, must-revalidate';own.ETag=zipped?record.etag.slice(0,-1)+'-gzip"':record.etag;
  const tags=String(request.headers?.['if-none-match']||'').split(',').map(t=>t.trim().replace(/^W\//,''));
  if(tags.includes('*')||tags.includes(own.ETag)){response.writeHead(304,own);response.end();return;}
 }
 own['Content-Length']=bytes.length;response.writeHead(200,own);response.end(request.method==='HEAD'?undefined:bytes);
}
