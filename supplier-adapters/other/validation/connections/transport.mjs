import https from 'node:https';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

export class ConnectionError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const denied4 = new BlockList();
for (const [ip, bits] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.0.0.0',24],['192.0.2.0',24],['192.168.0.0',16],['192.88.99.0',24],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',4],['240.0.0.0',4]]) denied4.addSubnet(ip,bits,'ipv4');
const global6 = new BlockList(); global6.addSubnet('2000::',3,'ipv6');
const denied6 = new BlockList();
for (const [ip,bits] of [['2001::',23],['2001:db8::',32],['2002::',16],['3ffe::',16],['3fff::',20]]) denied6.addSubnet(ip,bits,'ipv6');
export function isPublicAddress(address) {
  const type = isIP(address);
  return type === 4 ? !denied4.check(address,'ipv4') : type === 6 && global6.check(address,'ipv6') && !denied6.check(address,'ipv6');
}
export function approvedUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new ConnectionError('blocked_endpoint','Invalid supplier endpoint'); }
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || url.hash
      || !url.hostname || isIP(url.hostname.replace(/^\[|\]$/g,'')) || /(^|\.)(localhost|local|internal|test|invalid)$/.test(url.hostname)) {
    throw new ConnectionError('blocked_endpoint','Use an approved public HTTPS hostname without embedded credentials');
  }
  return url;
}

/** Server-owned endpoint configuration only. DNS is checked and pinned to the TLS request. */
export function createTransport({ origin, resolve = lookup, requestImpl = https.request, maxBytes = 1_500_000, timeoutMs = 8000, responseType = 'json' }) {
  if(!['json','html','image'].includes(responseType))throw new ConnectionError('invalid_request','Unsupported response type');
  const allowed = approvedUrl(origin).origin;
  return async function jsonRequest(value, { method = 'GET', headers = {}, body, signal } = {}) {
    const url = approvedUrl(value);
    if (url.origin !== allowed || !['GET','POST'].includes(method)) throw new ConnectionError('blocked_endpoint','Endpoint is outside the approved supplier origin');
    const activeSignal=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(signal?[signal]:[])]);
    if (activeSignal.aborted) throw new ConnectionError('timeout','Supplier request cancelled');
    let records;
    let onAbort;
    try { records = await Promise.race([resolve(url.hostname,{all:true,verbatim:true}),new Promise((_,reject)=>{onAbort=()=>reject(new ConnectionError('timeout','Supplier DNS deadline exceeded'));activeSignal.addEventListener('abort',onAbort,{once:true});})]); }
    catch(error) { if(error.code==='timeout')throw error;throw new ConnectionError('transport_error','Supplier DNS resolution failed'); }
    finally {if(onAbort)activeSignal.removeEventListener('abort',onAbort);}
    if(activeSignal.aborted)throw new ConnectionError('timeout','Supplier request cancelled');
    if (!records.length || records.some(record => !isPublicAddress(record.address))) throw new ConnectionError('blocked_endpoint','Supplier resolves to a non-public address');
    const address = records.find(record => record.family === 4) || records[0];
    const payload = body === undefined ? null : JSON.stringify(body);
    if (payload && Buffer.byteLength(payload) > 64000) throw new ConnectionError('invalid_request','Supplier request is too large');
    return await new Promise((resolveResult,reject) => {
      let settled = false;let timer;
      const finish = (error,result) => { if (!settled) { settled=true; clearTimeout(timer); error ? reject(error) : resolveResult(result); } };
      const req = requestImpl(url, {
        method, signal:activeSignal, agent: false, servername: url.hostname,
        lookup: (_host,options,callback) => options?.all ? callback(null,[address]) : callback(null,address.address,address.family),
        headers: { Accept:responseType==='html'?'text/html':responseType==='image'?'image/png,image/jpeg,image/webp':'application/json', 'Accept-Encoding':'identity', ...headers, ...(payload ? {'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)} : {}) }
      }, res => {
        res.on('error',()=>finish(new ConnectionError('transport_error','Supplier response interrupted')));
        const status = res.statusCode || 0;
        if (status < 200 || status >= 300) {
          const code = status===401||status===403?'unauthorized':status===429?'rate_limited':status>=300&&status<400?'redirect_blocked':'supplier_error';
          finish(new ConnectionError(code,`Supplier returned HTTP ${status}`));res.destroy();req.destroy();return;
        }
        const type = String(res.headers['content-type']||'');
        if (!(responseType==='html'?/^(?:text\/html|application\/xhtml\+xml)\b/i.test(type):responseType==='image'?/^image\/(?:png|jpeg|webp)(?:;|$)/i.test(type):/application\/(?:[\w.-]+\+)?json\b/i.test(type))) { finish(new ConnectionError('invalid_response','Supplier did not return JSON'));res.destroy();req.destroy();return; }
        let size=0; const chunks=[];
        res.on('data',chunk=>{size+=chunk.length;if(size>maxBytes){finish(new ConnectionError('invalid_response','Supplier response exceeds size limit'));res.destroy();req.destroy();}else chunks.push(chunk);});
        res.on('end',()=>{if(settled)return;try{finish(null,{data:responseType==='image'?Buffer.concat(chunks):responseType==='html'?Buffer.concat(chunks).toString('utf8'):JSON.parse(Buffer.concat(chunks).toString('utf8')),headers:res.headers});}catch{finish(new ConnectionError('invalid_response','Supplier returned malformed JSON'));}});
      });
      timer = setTimeout(()=>{finish(new ConnectionError('timeout','Supplier deadline exceeded'));req.destroy();},timeoutMs);
      req.on('error',error=>finish(new ConnectionError(error.name==='AbortError'?'timeout':'transport_error','Supplier request failed')));
      if(payload)req.write(payload);req.end();
    });
  };
}
