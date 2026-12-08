// Public company profiles only; these settings never grant social-account access.
export const socialPlatforms = {
 facebook: {label:'Facebook',hosts:['facebook.com','www.facebook.com']},
 instagram: {label:'Instagram',hosts:['instagram.com','www.instagram.com']},
 linkedin: {label:'LinkedIn',hosts:['linkedin.com','www.linkedin.com']},
 youtube: {label:'YouTube',hosts:['youtube.com','www.youtube.com','youtu.be']},
 x: {label:'X',hosts:['x.com','www.x.com','twitter.com','www.twitter.com']},
 tiktok: {label:'TikTok',hosts:['tiktok.com','www.tiktok.com']},
 threads: {label:'Threads',hosts:['threads.com','www.threads.com','threads.net','www.threads.net']},
 whatsapp: {label:'WhatsApp',hosts:['wa.me','www.whatsapp.com','whatsapp.com']}
};
export function validateSocialLinks(input) {
 const links={};
 for(const [id,platform] of Object.entries(socialPlatforms)) {
  const value=input[id]??'';
  if(typeof value!=='string'||value.length>2048)throw Object.assign(Error('Enter a valid '+platform.label+' profile URL.'),{status:400});
  if(!value.trim())continue;
  let url;try{url=new URL(value.trim());}catch{}
  if(!url||url.protocol!=='https:'||url.username||url.password||url.port||!platform.hosts.includes(url.hostname)||/[\r\n\0]/.test(value))throw Object.assign(Error('Use an HTTPS '+platform.label+' profile link on its official domain.'),{status:400});
  links[id]=url.href;
 }
 return links;
}
export function publicSocialLinks(value={}) {
 // Revalidate saved records before publishing, including records created by older releases.
 const links=[];
 for(const id of Object.keys(socialPlatforms))try{
  const url=validateSocialLinks({[id]:value[id]})[id];
  if(url)links.push({id,label:socialPlatforms[id].label,url});
 }catch{}
 return {links};
}
