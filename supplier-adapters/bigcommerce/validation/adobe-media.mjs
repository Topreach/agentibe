import {mediaUrl} from './offer-media.mjs';
export function adobeProductMedia(item,displayApproved){
 if(item.media_gallery!==undefined&&item.media_gallery!==null&&!Array.isArray(item.media_gallery))throw Error('Invalid Adobe media gallery.');
 const caption=value=>typeof value==='string'?value.replace(/<[^>]*>/g,'').slice(0,500):'';
 const image=(url,label)=>{url=mediaUrl(url);return url?{type:'image',url,caption:caption(label),origin:'supplier',displayRights:displayApproved===true}:null;};
 const gallery=(item.media_gallery||[]).slice(0,40).filter(v=>v&&v.disabled!==true),images=[image(item.small_image?.url,item.small_image?.label)],videos=[];
 for(const entry of gallery){if(entry.__typename==='ProductVideo'||entry.video_content){const url=mediaUrl(entry.video_content?.video_url);if(url)videos.push({type:'video',url,previewUrl:mediaUrl(entry.url),caption:caption(entry.video_content.video_title||entry.label),origin:'supplier',displayRights:displayApproved===true});}else images.push(image(entry.url,entry.label));}
 const unique=items=>[...new Map(items.filter(Boolean).map(v=>[v.url,v])).values()];return [...unique(images).slice(0,4),...unique(videos).slice(0,8)];
}
