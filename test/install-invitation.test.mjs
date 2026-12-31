import {englishUi} from './helpers/english-ui.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/install-invitation.js',import.meta.url),'utf8');
function run({path='/',installed=false,dismissed=0,blockedStorage=false}={}){
 const nodes=[],windowEvents={},documentEvents={},saved=[];
 const node=()=>({children:[],append(...args){this.children.push(...args);},setAttribute(){},remove(){this.removed=true;}});
 const window={scrollY:0,innerHeight:800,addEventListener:(name,fn)=>windowEvents[name]=fn};let heroBottom=600;
 vm.runInNewContext(source,{AgentibeLocale:englishUi,location:{pathname:path},navigator:{userAgent:'test'},matchMedia:()=>({matches:installed}),window,localStorage:{getItem:()=>dismissed,setItem:(_,value)=>{if(blockedStorage)throw Error('Unavailable');saved.push(value);}},Date,document:{visibilityState:'visible',createElement:node,querySelectorAll:()=>[],querySelector:selector=>selector==='.hero'?{getBoundingClientRect:()=>({bottom:heroBottom})}:null,addEventListener:(name,fn)=>documentEvents[name]=fn,body:{append:n=>nodes.push(n)}}});
 return {nodes,windowEvents,documentEvents,saved,engage(){window.scrollY=700;heroBottom=-1;if(path==='/'||path==='/index.html')windowEvents.scroll?.();else documentEvents.pointerup?.({target:{closest:()=>null}});},manual(){documentEvents.click?.({target:{closest:()=>true},preventDefault(){}});},heroScroll(){window.scrollY=500;windowEvents.scroll?.();},editable(){documentEvents.pointerup?.({target:{closest:()=>true}});}};
}
test('automatic invitation waits for engagement and never covers the initial homepage hero',()=>{
 for(const path of ['/','/index.html','/buy','/buyer/mobile']){const f=run({path});assert.equal(f.nodes.length,0);f.heroScroll();assert.equal(f.nodes.length,0);f.engage();assert.equal(f.nodes.length,1);f.engage();assert.equal(f.nodes.length,1);}
 for(const path of ['/apps','/admin','/supply','/supplier/dashboard','/buyer/login']){const f=run({path});f.engage();assert.equal(f.nodes.length,0);}
 const typing=run({path:'/buy'});typing.editable();assert.equal(typing.nodes.length,0);
});
test('dismissal lasts seven days and blocks repeat prompts even when storage is unavailable',()=>{
 for(const blockedStorage of [false,true]){const f=run({blockedStorage});f.engage();f.nodes[0].children[2].children[1].onclick();assert.equal(f.nodes[0].removed,true);f.engage();assert.equal(f.nodes.length,1);if(!blockedStorage)assert.ok(Number(f.saved[0])>Date.now()+6*86400000);}
 for(const config of [{installed:true},{dismissed:Date.now()+10000}]){const f=run(config);f.engage();assert.equal(f.nodes.length,0);}
});
test('explicit install entry is available after dismissal and installed event removes the invitation',()=>{
 const f=run({path:'/apps',dismissed:Date.now()+10000});f.manual();assert.equal(f.nodes.length,1);f.windowEvents.appinstalled();assert.equal(f.nodes[0].removed,true);f.manual();assert.equal(f.nodes.length,1);
});
test('browser install is prompted only by the install button',async()=>{
 const f=run();let prompts=0;f.windowEvents.beforeinstallprompt({preventDefault(){},prompt:async()=>prompts++,userChoice:Promise.resolve({outcome:'accepted'})});f.engage();assert.equal(prompts,0);await f.nodes[0].children[2].children[0].onclick();assert.equal(prompts,1);assert.equal(f.nodes[0].removed,true);
});
