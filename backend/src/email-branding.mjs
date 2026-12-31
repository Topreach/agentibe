import {readFile} from 'node:fs/promises';

const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const logoUrl=new URL('../../public/agentibe-logo.png',import.meta.url);
let logo;
function paragraph(text,origin){
 let html='',offset=0;
 for(const match of text.matchAll(/https:\/\/[^\s<>"']+/g)){
  html+=escape(text.slice(offset,match.index));let url;
  try{url=new URL(match[0]);}catch{}
  const safe=url&&url.origin===origin&&!url.username&&!url.password;
  html+=safe?'<a dir="ltr" href="'+escape(url.href)+'" style="color:#075333;text-decoration:underline;word-break:break-word">'+escape(match[0])+'</a>':escape(match[0]);offset=match.index+match[0].length;
 }
 return (html+escape(text.slice(offset))).replaceAll('\n','<br>');
}
/** Fixed, first-party CID artwork; never fetch URLs or accept arbitrary HTML. */
export async function brandedEmail({subject,text,origin='https://agentibe.com',language='en'}){
 const locale=language==='ar'?'ar':'en',direction=locale==='ar'?'rtl':'ltr';
 const url=new URL(origin);if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Invalid branded email origin.');
 logo??=await readFile(logoUrl);
 const content=String(text).split(/\n{2,}/).map(p=>'<p style="margin:0 0 20px;line-height:1.65;overflow-wrap:anywhere">'+paragraph(p,url.origin)+'</p>').join('');
 return {html:'<!doctype html><html lang="'+locale+'" dir="'+direction+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escape(subject)+'</title></head><body style="margin:0;padding:24px 12px;background:#f5f7f1;color:#173c31;font-family:Arial,Helvetica,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #dce8df;border-radius:16px"><tr><td style="padding:28px 28px 24px;border-bottom:1px solid #dce8df"><a href="'+escape(url.origin)+'" aria-label="Agentibe home"><img src="cid:agentibe-logo@agentibe.com" alt="Agentibe AI" width="220" style="display:block;width:220px;max-width:100%;height:auto;border:0"></a></td></tr><tr><td style="padding:28px;font-size:16px"><h1 style="font-size:22px;line-height:1.35;margin:0 0 24px;color:#073c31">'+escape(subject)+'</h1>'+content+'</td></tr><tr><td style="padding:20px 28px;border-top:1px solid #dce8df;font-size:12px;line-height:1.6;color:#486453">'+(locale==='ar'?'Agentibe AI &middot; مساعدك في الشراء':'Agentibe AI &middot; Your buying companion')+'<br><a href="'+escape(url.origin)+'" style="color:#075333">'+escape(url.hostname)+'</a></td></tr></table></td></tr></table></body></html>',attachments:[{filename:'agentibe-logo.png',content:logo,contentType:'image/png',contentDisposition:'inline',cid:'agentibe-logo@agentibe.com'}]};
}
