import test from 'node:test';
import assert from 'node:assert/strict';
import {auditPublicDiscovery} from '../scripts/audit-public-discovery.mjs';
import {applyPageMetadata,discoveryDocument,discoveryPaths,pageMetadata} from '../backend/src/page-metadata.mjs';
const origin='https://agentibe.example';
test('homepage alias has the same buyer-and-supplier metadata and canonical origin',()=>{
 const home=pageMetadata('/'),alias=pageMetadata('/index.html');assert.equal(alias.title,home.title);assert.equal(alias.description,home.description);assert.equal(alias.canonical,'/');assert.match(home.description,/goods or services/);assert.match(home.description,/Suppliers/);
});
function fixture({block=false,noindex=false,missing=false,insecure=false,redirect=false}={}){
 return async url=>{const path=new URL(url).pathname;
  if(redirect)return new Response('',{status:302,headers:{Location:'https://other.example'}});
  if(path==='/robots.txt')return new Response('User-agent: *\nDisallow: '+(block?'/':'/api/')+'\nSitemap: '+origin+'/sitemap.xml\n');
  if(path==='/sitemap.xml')return new Response(discoveryDocument(path,origin).body);
  return new Response(applyPageMetadata('<html><head><title>Old</title></head><body><main id="main"></main>'+(!missing?'<h1>Page</h1>':'')+(insecure?'<img src="http://example.com/photo.jpg">':'')+'</body></html>',path,origin),{headers:noindex?{'X-Robots-Tag':'noindex'}:{}});
 };
}
test('discovery auditor checks public pages and explicitly leaves Google indexing unverified',async()=>{const r=await auditPublicDiscovery(origin,{fetchImpl:fixture()});assert.equal(r.status,'passed');assert.equal(r.requests,8);assert.equal(r.googleIndexingVerified,false);assert.equal(r.readOnly,true);});
test('auditor detects crawl blocking, response noindex, redirects and insecure assets',async()=>{for(const input of [{block:true},{noindex:true},{insecure:true},{redirect:true}]){const r=await auditPublicDiscovery(origin,{fetchImpl:fixture(input)});assert.equal(r.status,'action_required');}});
test('auditor rejects credentials and paths before making any request',async()=>{let calls=0;for(const value of ['https://secret:password@agentibe.example','http://agentibe.example','https://agentibe.example/private','https://agentibe.example/?token=secret'])await assert.rejects(auditPublicDiscovery(value,{fetchImpl:async()=>{calls++;}}));assert.equal(calls,0);});
test('buyer and seller have real initial HTML headings without changing private account pages',()=>{for(const path of ['/buy','/supply']){const html=applyPageMetadata('<head></head><main id="main"></main>',path,origin);assert.match(html,/<h1>Agentibe (Buyer|Seller) Bot<\/h1>/);assert.match(html,/data-public-entry/);assert.ok(discoveryPaths.includes(path));}const privatePage=applyPageMetadata('<head></head><main id="main"></main>','/supplier/dashboard',origin);assert.ok(!privatePage.includes('data-public-entry'));assert.match(privatePage,/noindex/);});

test('Googlebot-specific grouped rules and narrower path exclusions are checked',async()=>{
 const basic=fixture(),fetchImpl=async url=>new URL(url).pathname==='/robots.txt'?new Response('User-agent: Googlebot\nUser-agent: Bingbot\nDisallow: /buy\nAllow: /buy/public\nUser-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml'):basic(url),report=await auditPublicDiscovery(origin,{fetchImpl});assert.equal(report.status,'action_required');assert.ok(report.checks.some(c=>c.path==='/buy'&&c.status==='action_required'&&c.detail.includes('crawl')));assert.ok(report.checks.some(c=>c.path==='/supply'&&c.status==='passed'&&c.detail.includes('crawl')));
});
