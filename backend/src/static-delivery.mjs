import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
import {gzip} from 'node:zlib';
import {promisify} from 'node:util';
const compress=promisify(gzip),cache=new Map(),pending=new Map();
const maximumBytes=8*1024*1024,maximumEntries=32;let cacheBytes=0;
/** Stream the allowlisted public overview without buffering the movie per viewer. */
export async function sendStaticMedia(request,response,url,headers){
 const info=await stat(url),length=info.size,etag='"'+length.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'-'+Math.trunc(info.ctimeMs).toString(16)+'"';
 const own={...headers,'Content-Type':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'public, max-age=3600, s-maxage=86400','ETag':etag,'Last-Modified':info.mtime.toUTCString()};
 const tags=String(request.headers?.['if-none-match']||'').split(',').map(t=>t.trim().replace(/^W\//,''));
 if(tags.includes('*')||tags.includes(etag)){response.writeHead(304,own);response.end();return;}
 let start=0,end=length-1,status=200;const range=request.method==='GET'?request.headers?.range:null,ifRange=request.headers?.['if-range'];
 const rangeAllowed=!ifRange||ifRange===etag||(Number.isFinite(Date.parse(ifRange))&&Math.floor(info.mtimeMs/1000)<=Math.floor(Date.parse(ifRange)/1000));
 if(range&&rangeAllowed){
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);let valid=!!match&&(match[1]!==''||match[2]!=='');
  if(valid){if(match[1]===''){const suffix=Number(match[2]);valid=Number.isSafeInteger(suffix)&&suffix>0;start=Math.max(0,length-suffix);}else{start=Number(match[1]);end=match[2]===''?end:Number(match[2]);valid=Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&start<length&&end>=start;end=Math.min(end,length-1);}}
  if(!valid||length===0){response.writeHead(416,{...own,'Content-Range':'bytes */'+length,'Content-Length':0});response.end();return;}
  status=206;own['Content-Range']='bytes '+start+'-'+end+'/'+length;
 }
 own['Content-Length']=status===206?end-start+1:length;response.writeHead(status,own);
 if(request.method==='HEAD'||length===0){response.end();return;}
 try{await pipeline(createReadStream(url,{start,end}),response);}catch(error){if(!response.destroyed)throw error;}
}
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
