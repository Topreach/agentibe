import {mediaUrl} from './offer-media.mjs';
const caption=v=>typeof v==='string'?v.replace(/<[^>]*>/g,'').slice(0,500):'';
export function bigcommerceProductMedia(item,approved){
 const edges=(connection,limit)=>{if(connection==null)return [];if(!Array.isArray(connection.edges)||connection.edges.length>limit)throw Error('Invalid bounded BigCommerce media response');return connection.edges.map(e=>e?.node).filter(Boolean);};
 const images=[item.defaultImage,...edges(item.images,4)],videos=edges(item.videos,4),seen=new Set(),out=[];
 for(const image of images){const url=mediaUrl(image?.url);if(!url||seen.has(url))continue;seen.add(url);out.push({type:'image',url,caption:caption(image.altText),origin:'supplier',displayRights:approved===true});}
 for(const video of videos){const url=mediaUrl(video.url);if(!url||seen.has(url))continue;seen.add(url);out.push({type:'video',url,caption:caption(video.title),origin:'supplier',displayRights:approved===true});}
 return out.slice(0,12);
}
