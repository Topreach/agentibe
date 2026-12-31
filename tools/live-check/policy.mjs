export function checkedOrigin(value,{allowLocal=false}={}){
 const url=new URL(value),local=['127.0.0.1','localhost','[::1]'].includes(url.hostname);
 if(url.username||url.password||url.pathname!=='/'||url.search||url.hash||!(url.protocol==='https:'||allowLocal&&local&&url.protocol==='http:'))throw Error('Use an HTTPS origin without credentials, path, query or fragment.');
 return url.origin;
}
export function allowedRequest(value,method,origin){
 try{const url=new URL(value);return url.origin===origin&&['GET','HEAD'].includes(method)&&!url.pathname.endsWith('.mp4');}catch{return false;}
}
export const publicPages=['/','/buy','/supply','/apps','/contact','/privacy','/terms','/supplier/api-guide','/buyer/login','/buyer/forgot-password','/buyer/reset-password','/supplier/login','/supplier/register','/supplier/forgot-password','/supplier/two-factor','/account-deletion','/buyer/delete-account','/supplier/delete-account','/admin/login'];
