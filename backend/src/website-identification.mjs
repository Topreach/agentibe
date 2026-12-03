import {approvedUrl,createTransport} from './connections/transport.mjs';
export const IDENTIFICATION_VERSION='public-signals-v1';
const labels={shopify:'Shopify',woocommerce:'WooCommerce',bigcommerce:'BigCommerce',adobe:'Adobe Commerce / Magento'};
export function identifyPublicSignals({url,html='',headers={}}){
 const page=approvedUrl(url),evidence=[],frontends=[],infrastructure=[],contentSignals=[];
 const add=(platform,signal,strength='medium')=>evidence.push({platform,signal,strength,sourceUrl:page.href});
 const markup=html.replace(/<!--[\s\S]*?-->/g,''),scripts=[...markup.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)].map(m=>m[0]).join('\n'),assets=[...markup.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(m=>m[1]);
 if(page.hostname.endsWith('.myshopify.com'))add('shopify','Shopify-owned storefront hostname','strong');
 if(/(?:window\.)?Shopify\.shop\s*=/.test(scripts))add('shopify','Shopify storefront configuration in page scripts','strong');
 if(assets.some(a=>/^(?:https?:)?\/\/cdn\.shopify\.com\//i.test(a)))add('shopify','Shopify CDN asset reference');
 if(assets.some(a=>/\/wp-content\/plugins\/woocommerce(?:\/|-)/i.test(a)))add('woocommerce','WooCommerce plugin asset path','strong');
 if(/<body\b[^>]*class=["'][^"']*\bwoocommerce(?:-page)?\b/i.test(markup))add('woocommerce','WooCommerce storefront body class');
 if(assets.some(a=>/\/wp-json\/wc\/store\//i.test(a)))add('woocommerce','WooCommerce Store API reference','strong');
 if(assets.some(a=>/^(?:https?:)?\/\/cdn\d*\.bigcommerce\.com\/s-/i.test(a)))add('bigcommerce','BigCommerce store CDN asset path','strong');
 if(/\bstencilBootstrap\s*\(/.test(scripts))add('bigcommerce','BigCommerce Stencil bootstrap signature');
 if(assets.some(a=>/\/(?:Magento_[A-Za-z]+|mage)\//.test(a)))add('adobe','Magento module asset path','strong');
 if(/<script\b[^>]*type=["']text\/x-magento-init["']/i.test(markup))add('adobe','Magento initialization script','strong');
 const front=(id,signal)=>frontends.push({name:id,signal,sourceUrl:page.href,confidence:'observed_hint'});
 if(assets.some(a=>/\/_next\/static\//.test(a))||/<script\b[^>]*id=["']__NEXT_DATA__["']/.test(markup))front('Next.js','Next.js static assets or page data');
 if(assets.some(a=>/\/_nuxt\//.test(a))||/<script\b[^>]*id=["']__NUXT_DATA__["']/.test(markup))front('Nuxt / Vue','Nuxt application asset signature');
 if(/\bng-version=["'][\d.]+["']/.test(markup))front('Angular','Angular version attribute');
 if(/\bdata-reactroot(?:\s|=|>)/.test(markup))front('React','React root attribute');
 if(/<meta\b[^>]*name=["']generator["'][^>]*content=["']WordPress\b/i.test(markup))infrastructure.push({name:'WordPress',kind:'cms_hint',sourceUrl:page.href});
 if(!infrastructure.some(i=>i.name==='WordPress')&&assets.some(a=>a.includes('/wp-content/')||a.includes('/wp-includes/')))infrastructure.push({name:'WordPress',kind:'cms_asset_hint',sourceUrl:page.href});
 if(String(headers.server||'').toLowerCase()==='cloudflare'||headers['cf-ray'])infrastructure.push({name:'Cloudflare',kind:'delivery_or_protection',sourceUrl:page.href});
 if(/express/i.test(String(headers['x-powered-by']||'')))infrastructure.push({name:'Express',kind:'server_header_hint',sourceUrl:page.href});
 let visited=0;const walk=value=>{if(++visited>250||!value||typeof value!=='object')return;for(const type of [].concat(value['@type']||[]))if(['Product','Service','OfferCatalog'].includes(type)&&!contentSignals.some(x=>x.type===type))contentSignals.push({type,sourceUrl:page.href,status:'website_declared'});for(const v of Object.values(value))if(v&&typeof v==='object')for(const item of Array.isArray(v)?v:[v])walk(item);};
 for(const m of markup.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{walk(JSON.parse(m[1]));}catch{}}
 return {evidence,frontends,infrastructure,contentSignals};
}
export async function identifyWebsite(website,{transportFactory=createTransport,clock=()=>new Date().toISOString()}={}){
 const url=approvedUrl(website);if(url.search)throw Error('Use the public website address without query parameters');const signal=AbortSignal.timeout(12000),send=transportFactory({origin:url.origin,responseType:'html',maxBytes:300000,timeoutMs:5000}),attempts=[],observations=[identifyPublicSignals({url:url.href})];let home='';
 const read=async value=>{try{const r=await send(value,{signal});if(/cf-chl-|challenge-platform|<title[^>]*>\s*(?:Just a moment|Attention Required)/i.test(r.data)){attempts.push({url:value,status:'challenge_page'});return '';}attempts.push({url:value,status:'retrieved'});observations.push(identifyPublicSignals({url:value,html:r.data,headers:r.headers}));return r.data;}catch(e){attempts.push({url:value,status:['timeout','unauthorized','redirect_blocked','blocked_endpoint','rate_limited','invalid_response'].includes(e.code)?e.code:'unavailable'});return '';}};
 home=await read(url.href);const links=new Set();for(const m of home.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)){try{const link=new URL(m[1],url);if(link.origin===url.origin&&!link.search&&!link.hash&&/^\/(?:shop|products|collections|services)(?:\/[^/]+)?\/?$/i.test(link.pathname))links.add(link.href);}catch{}if(links.size===2)break;}for(const link of links)if(!signal.aborted)await read(link);
 const unique=key=>[...new Map(observations.flatMap(o=>o[key]).map(v=>[JSON.stringify(v),v])).values()],evidence=unique('evidence'),candidates=Object.keys(labels).map(id=>{const items=evidence.filter(e=>e.platform===id),score=[...new Map(items.map(e=>[e.signal,e])).values()].reduce((n,e)=>n+(e.strength==='strong'?3:1),0);return {id,label:labels[id],score,evidence:items};}).filter(c=>c.score).sort((a,b)=>b.score-a.score),strong=candidates.filter(c=>c.score>=3),best=strong.length===1?strong[0]:candidates.length===1?candidates[0]:null;
 return {version:IDENTIFICATION_VERSION,website:url.href,checkedAt:clock(),status:attempts.some(a=>a.status==='retrieved')?'completed':'limited',platform:{id:best?.id||'unknown',label:best?.label||'Not determined',confidence:strong.length>1?'conflicting':best?(best.score>=3?'high':'low'):'insufficient'},candidates,evidence,frontends:unique('frontends'),infrastructure:unique('infrastructure'),contentSignals:unique('contentSignals'),pageAttempts:attempts,requiresConfirmation:true,connectionChanged:false,notice:'Public technology signals are provisional. They do not verify ownership, API access, business reliability or connection compatibility. Server languages and private backends may not be visible.'};
}
