/* A short-lived, same-tab draft handoff. Never send a demo brief automatically. */
(()=>{
 const key='agentibe-homepage-brief',lifetime=15*60*1000;
 function valid(value,now){return value?.version===1&&typeof value.source==='string'&&value.source.trim().length>0&&value.source.length<=2000&&!value.source.includes('\0')&&Number.isSafeInteger(value.at)&&value.at<=now&&value.at>now-lifetime&&(value.scope===undefined||['local','foreign'].includes(value.scope))&&(value.supplierCountry===undefined||/^[A-Z]{2}$/.test(value.supplierCountry));}
 globalThis.AgentibeHomepageBrief={
  save(storage,source,now=Date.now(),context={}){const value={version:1,source,at:now,...(context.scope?{scope:context.scope}:{}),...(context.supplierCountry?{supplierCountry:context.supplierCountry}:{})};if(!valid(value,now))return false;try{storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}},
  take(storage,now=Date.now()){try{const raw=storage.getItem(key);storage.removeItem(key);if(!raw||raw.length>12000)return null;const value=JSON.parse(raw);return valid(value,now)?{source:value.source,scope:value.scope||'local',supplierCountry:value.scope==='foreign'?value.supplierCountry||null:null}:null;}catch{return null;}}
 };
})();
