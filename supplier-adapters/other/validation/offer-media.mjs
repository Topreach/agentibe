import {approvedUrl,createTransport} from './connections/transport.mjs';
export function mediaUrl(value){try{return approvedUrl(value).href;}catch{return null;}}
// Block SVG/HTML and tiny beacons. No claim that dimensions alone detect every tracking image.
export function validateRaster(bytes,type){
 let width,height;const b=Buffer.from(bytes);
 if(type==='image/png'&&b.length>=24&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){width=b.readUInt32BE(16);height=b.readUInt32BE(20);}
 else if(type==='image/jpeg'&&b[0]===255&&b[1]===216){for(let i=2;i+8<b.length;){if(b[i++]!==255)break;let marker=b[i++];if(marker===217||marker===218)break;if(marker===216||marker===1)continue;const size=b.readUInt16BE(i);if(size<2||i+size>b.length)break;if([192,193,194].includes(marker)){height=b.readUInt16BE(i+3);width=b.readUInt16BE(i+5);break;}i+=size;}}
 else if(type==='image/webp'&&b.length>=30&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){const kind=b.toString('ascii',12,16);if(kind==='VP8X'){width=1+b.readUIntLE(24,3);height=1+b.readUIntLE(27,3);}else if(kind==='VP8 '&&b[23]===157&&b[24]===1&&b[25]===42){width=b.readUInt16LE(26)&16383;height=b.readUInt16LE(28)&16383;}else if(kind==='VP8L'&&b[20]===47){const n=b.readUInt32LE(21);width=1+(n&16383);height=1+((n>>>14)&16383);}}
 if(!width||!height||width<16||height<16||width*height>16000000)throw Error('Unsupported or unsafe supplier image.');return {bytes:b,type,width,height};
}
export async function readOfferImage(offer,index,preview=false,{transportFactory=createTransport}={}){
 if(!Number.isInteger(index)||index<0||index>=12)throw Error('Image not found.');const item=offer.media?.[index];const url=mediaUrl(preview?item?.previewUrl:item?.type==='image'?item.url:null);if(!url)throw Error('Image not found.');
 const {data,headers}=await transportFactory({origin:new URL(url).origin,responseType:'image',maxBytes:4000000,timeoutMs:6000})(url);return validateRaster(data,String(headers['content-type']||'').split(';')[0].toLowerCase());
}
