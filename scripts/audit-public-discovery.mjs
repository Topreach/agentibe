import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const pages=['/','/buy','/supply','/supplier/api-guide','/apps','/contact'];
export async function auditPublicDiscovery(origin,{fetchImpl=fetch,allowLocal=false}={}){
 const base=new URL(origin),local=['127.0.0.1','localhost','[::1]'].includes(base.hostname);
 if(base.username||base.password||base.pathname!=='/'||base.search||base.hash||base.protocol!=='https:'&&!(allowLocal&&local&&base.protocol==='http:'))throw Error('Use a public HTTPS origin.');
 const checks=[];let requests=0;
 async function read(path){
  const response=await fetchImpl(new URL(path,base),{redirect:'manual',credentials:'omit',headers:{Accept:'text/html, application/xml, text/plain'},signal:AbortSignal.timeout(12000)});requests++;
  if(response.status!==200){await response.body?.cancel();throw Error('HTTP '+response.status);}
  const reader=response.body?.getReader();let text='',size=0;const decoder=new TextDecoder();
  if(reader)try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1048576)throw Error('Public document exceeds 1 MB.');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  return {text,headers:response.headers};
 }
 const check=(path,pass,detail)=>checks.push({path,status:pass?'passed':'action_required',detail});
 let robots='',sitemap='';
 for(const path of ['/robots.txt','/sitemap.xml'])try{const value=await read(path);if(path==='/robots.txt')robots=value.text;else sitemap=value.text;check(path,true,'HTTP 200');}catch{check(path,false,'Public document could not be retrieved as HTTP 200.');}
 check('/robots.txt',robots.includes('Sitemap: '+new URL('/sitemap.xml',base).href),'Canonical sitemap declaration');
 // Combine matching user-agent groups; specific Googlebot groups take precedence over *.
 const groups=[];let group={agents:[],rules:[]};
 const flush=()=>{if(group.agents.length)groups.push(group);group={agents:[],rules:[]};};
 for(const raw of robots.split(/\r?\n/)){const match=raw.replace(/#.*/,'').trim().match(/^([^:]+):\s*(.*)$/);if(!match)continue;const key=match[1].toLowerCase(),value=match[2].trim();if(key==='user-agent'){if(group.rules.length)flush();group.agents.push(value.toLowerCase());}else if(['allow','disallow'].includes(key)&&group.agents.length&&value)group.rules.push({allow:key==='allow',path:value});}flush();
 const specific=groups.filter(g=>g.agents.includes('googlebot')),selected=specific.length?specific:groups.filter(g=>g.agents.includes('*'));
 const robotsAllows=path=>{const matches=[];for(const rule of selected.flatMap(g=>g.rules)){const end=rule.path.endsWith('$'),source=(end?rule.path.slice(0,-1):rule.path).split('*').map(part=>part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');if(new RegExp('^'+source+(end?'$':'')).test(path))matches.push({...rule,size:rule.path.replaceAll('*','').length});}matches.sort((a,b)=>b.size-a.size||Number(b.allow)-Number(a.allow));return matches[0]?.allow!==false;};
 check('/robots.txt',robotsAllows('/'),'Googlebot may crawl the homepage');
 for(const path of pages){
  check(path,robotsAllows(path),'Googlebot may crawl this public path');
  check('/sitemap.xml',sitemap.includes('<loc>'+new URL(path,base).href+'</loc>'),'Sitemap includes '+path);
  try{const {text,headers}=await read(path),title=text.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]||'',tags=[...text.matchAll(/<(?:meta|link)\b[^>]*>/gi)].map(m=>m[0]);
   const attr=(tag,name)=>tag.match(new RegExp('\\b'+name+'=["\']([^"\']*)["\']','i'))?.[1]||'';
   const description=tags.find(t=>attr(t,'name').toLowerCase()==='description'),canonical=tags.find(t=>attr(t,'rel').toLowerCase()==='canonical'),robotsMeta=tags.filter(t=>['robots','googlebot'].includes(attr(t,'name').toLowerCase())).map(t=>attr(t,'content')).join(' ');
   check(path,!!title.trim()&&!!attr(description||'','content').trim(),'Page title and description');
   check(path,attr(canonical||'','href')===new URL(path,base).href,'HTTPS canonical URL');
   check(path,!/noindex|none/i.test(robotsMeta+' '+(headers.get('x-robots-tag')||'')),'No public noindex directive');
   check(path,/<h1\b/i.test(text),'Heading is present in server HTML');
   const assets=[...text.matchAll(/<(?:img|script|link|source)\b[^>]*>/gi)].map(m=>m[0]).filter(tag=>!/^<link/i.test(tag)||/stylesheet|icon|preload|manifest|prefetch/i.test(attr(tag,'rel')));
   check(path,!assets.some(tag=>/(?:src|href|srcset)=["']http:\/\//i.test(tag)),'No explicit HTTP asset references');
  }catch{check(path,false,'Public HTML could not be inspected.');}
 }
 return {checkedAt:new Date().toISOString(),origin:base.origin,readOnly:true,requests,status:checks.every(c=>c.status==='passed')?'passed':'action_required',checks,googleIndexingVerified:false,scope:'Public crawl prerequisites only; Search Console ownership and Google indexing require account verification.'};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))try{const {values}=parseArgs({options:{origin:{type:'string',default:'https://agentibe.com'}}});const report=await auditPublicDiscovery(values.origin);console.log(JSON.stringify(report,null,2));if(report.status!=='passed')process.exitCode=2;}catch{console.error('Public discovery audit could not complete. Use an HTTPS origin; no private configuration is needed.');process.exitCode=1;}
