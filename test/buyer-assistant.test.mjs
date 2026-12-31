import {englishUi} from './helpers/english-ui.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../public/buyer-assistant.js',import.meta.url),'utf8');
function fixture({role='buyer',path='/buy',stored={},hour=9}={}){
 const nodes=[],handlers={},timers=[];let saved=stored;
 const node=()=>({children:[],append(...items){this.children.push(...items);},prepend(item){this.children.unshift(item);},setAttribute(){},replaceChildren(){this.children=[];},showModal(){this.open=true;},close(){this.open=false;},remove(){this.removed=true;},contains(){return false;}});
 const body=node();body.dataset={role};body.append=(item)=>nodes.push(item);
 class Clock extends Date{constructor(){super(2026,11,3,hour,0);}}
 const context={AgentibeLocale:englishUi,document:{body,hidden:false,createElement:node,addEventListener:(event,fn)=>handlers[event]=fn,querySelector:()=>null,getElementById:()=>null},location:{pathname:path},localStorage:{getItem:()=>JSON.stringify(saved),setItem:(_,value)=>{saved=JSON.parse(value);}},window:{addEventListener:(event,fn)=>handlers[event]=fn},navigator:{userAgent:'test'},matchMedia:()=>({matches:false}),setInterval:fn=>timers.push(fn),setTimeout:()=>1,clearTimeout(){},Date:Clock};
 vm.runInNewContext(source,context);return {nodes,handlers,timers,state:()=>saved};
}
test('assistant is buyer-only and excluded from admin, auth and supplier surfaces',()=>{for(const options of [{role:'supplier'},{path:'/admin'},{path:'/buyer/login'}])assert.equal(fixture(options).nodes.length,0);});
test('morning greetings require opt-in and stop outside the morning window',()=>{assert.equal(fixture().nodes.length,2);assert.equal(fixture({stored:{enabled:true},hour:13}).nodes.length,2);assert.equal(fixture({stored:{enabled:true},hour:8}).nodes.length,2);});
test('morning greeting is capped once per local day and can be paused',()=>{const f=fixture({stored:{enabled:true}});assert.equal(f.nodes.length,3);f.timers[0]();assert.equal(f.nodes.length,3);f.nodes[2].children.at(-1).onclick();assert.equal(f.state().enabled,false);assert.equal(f.nodes[2].removed,true);assert.equal(fixture({stored:f.state()}).nodes.length,2);});
test('installation waits for an explicit click and uses the retained browser prompt',async()=>{const f=fixture();let prompts=0;f.handlers.beforeinstallprompt({preventDefault(){},prompt:async()=>{prompts++;},userChoice:Promise.resolve({outcome:'dismissed'})});assert.equal(prompts,0);await f.nodes[0].children[0].onclick();assert.equal(prompts,1);});
