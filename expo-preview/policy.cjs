function roleOf(role){if(!['buyer','seller'].includes(role))throw Error('Open the separate Buyer Bot or Seller Bot project.');return role;}
function originOf(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use an HTTPS Agentibe origin without a path or credentials.');return u.origin;}
function rolePath(role){return roleOf(role)==='seller'?'/supplier/mobile':'/buyer/mobile';}
function navigation(value,origin,role){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return 'blocked';if(u.origin!==origin)return 'external';if(/^\/(admin|api\/admin)(?:\/|$)/.test(u.pathname))return 'blocked';if(role==='buyer'&&/^\/(supplier|supply)(?:\/|$)/.test(u.pathname)||role==='seller'&&/^\/(buyer|buy)(?:\/|$)/.test(u.pathname))return 'wrong_role';return 'internal';}catch{return 'blocked';}}
module.exports={originOf,roleOf,rolePath,navigation};
