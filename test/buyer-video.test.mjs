import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {presentListing} from '../backend/src/engine.mjs';
import {normaliseUniversalOffer} from '../backend/src/connections/extended-drivers.mjs';
import {createServiceOffers} from '../sandbox/services/offers.mjs';
const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const source=app.slice(app.indexOf('function buyerVideoSource('),app.indexOf('function mountBuyerOfferDetails('));
const context=vm.createContext({URL});vm.runInContext(source,context);
test('video sources allow public HTTPS media and normalize supported provider embeds',()=>{
 for(const url of ['javascript:alert(1)','http://supplier.example/demo.mp4','https://user:secret@supplier.example/demo.mp4','https://127.0.0.1/demo.mp4','https://[::1]/demo.mp4','https://host.local/demo.mp4','https://supplier.example:8443/demo.mp4'])assert.equal(context.buyerVideoSource(url),null);
 assert.equal(context.buyerVideoSource('https://cdn.supplier.example/demo.mp4?token=example').kind,'file');
 assert.equal(context.buyerVideoSource('https://cdn.supplier.example/demo.webm').kind,'file');
 assert.match(context.buyerVideoSource('https://youtu.be/abcdefghijk').url,/^https:\/\/www.youtube-nocookie.com\/embed\/abcdefghijk/);
 assert.equal(context.buyerVideoSource('https://www.youtube.com/watch?v=bad').kind,'link');
 assert.equal(context.buyerVideoSource('https://vimeo.com/12345678').url,'https://player.vimeo.com/video/12345678');
 assert.equal(context.buyerVideoSource('https://cdn.supplier.example/live.m3u8').kind,'link');
 assert.equal(context.buyerVideoSource('https://youtube.com.attacker.example/embed/abcdefghijk').kind,'link');
});
test('service video reaches buyer only when both supplier and registry grant display permission',()=>{
 const config={id:'sandbox-services',name:'Sandbox services',baseUrl:'https://sandbox.example.com',supplierCountry:'BH',categories:['services'],mediaDisplayApproved:true};
 const offer=createServiceOffers({origin:config.baseUrl,connectionId:config.id,at:new Date().toISOString()})[0];
 offer.media=[{type:'video',url:config.baseUrl+'/demo.webm',caption:'Service demonstration',display_permission:'supplier_authorised'}];
 const view=approved=>presentListing(normaliseUniversalOffer(offer,{...config,mediaDisplayApproved:approved},new Date().toISOString()));
 assert.equal(view(true).media[0].type,'video');assert.equal(view(true).media[0].caption,'Service demonstration');assert.equal(view(false).media.length,0);
 offer.media[0].display_permission='not_granted';assert.equal(view(true).media.length,0);
});
