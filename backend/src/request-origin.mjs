/** Trust a declared HTTPS public origin only through the explicitly local proxy. */
export function requestOrigin(request,{publicOrigin=process.env.AGENTIBE_PUBLIC_ORIGIN}={}){
 const host=String(request.headers?.host||'localhost');
 if(publicOrigin){const configured=new URL(publicOrigin);if(!['http:','https:'].includes(configured.protocol)||configured.username||configured.password||configured.pathname!=='/'||configured.search||configured.hash)throw Error('AGENTIBE_PUBLIC_ORIGIN must be a website origin.');
  const local=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(request.socket?.remoteAddress);
  const forwarded=String(request.headers?.['x-forwarded-host']||'');
  if(local&&(host===configured.host||forwarded===configured.host))return configured.origin;
 }
 return (request.socket?.encrypted?'https://':'http://')+host;
}
export const secureRequest=request=>requestOrigin(request).startsWith('https://');
