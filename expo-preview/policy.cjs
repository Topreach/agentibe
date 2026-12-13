function originOf(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use an HTTPS Agentibe origin without a path or credentials.');return u.origin;}
function rolePath(role){return role==='seller'?'/supplier/mobile':'/buyer/mobile';}
function navigation(value,origin){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return 'blocked';if(u.origin!==origin)return 'external';if(/^\/(admin|api\/admin)(?:\/|$)/.test(u.pathname))return 'blocked';return 'internal';}catch{return 'blocked';}}
module.exports={originOf,rolePath,navigation};
