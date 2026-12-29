import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from '../mobile/node_modules/playwright-core/index.mjs';
import {inflateSync,deflateSync} from 'node:zlib';

// Apple's store icon must have no alpha channel, even when all pixels are opaque.
function opaquePng(input){
 const width=input.readUInt32BE(16),height=input.readUInt32BE(20);if(input[25]===2)return input;
 if(input[24]!==8||input[25]!==6||input[28]!==0||width>2048||height>2048)throw Error('Unsupported icon PNG.');
 const parts=[];for(let at=8;at<input.length;){const size=input.readUInt32BE(at),type=input.toString('ascii',at+4,at+8);if(type==='IDAT')parts.push(input.subarray(at+8,at+8+size));at+=size+12;}
 const packed=inflateSync(Buffer.concat(parts),{maxOutputLength:height*(width*4+1)}),stride=width*4,rgba=Buffer.alloc(stride*height),rgb=Buffer.alloc(height*(width*3+1));
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){const filter=packed[y*(stride+1)];if(filter>4)throw Error('Invalid PNG filter.');for(let x=0;x<stride;x++){const a=x>=4?rgba[y*stride+x-4]:0,b=y?rgba[(y-1)*stride+x]:0,c=y&&x>=4?rgba[(y-1)*stride+x-4]:0;rgba[y*stride+x]=(packed[y*(stride+1)+x+1]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;}
  for(let x=0;x<width;x++){const source=y*stride+x*4;if(rgba[source+3]!==255)throw Error('Native icon contains transparent pixels.');rgba.copy(rgb,y*(width*3+1)+1+x*3,source,source+3);}}
 const crc=bytes=>{let n=0xffffffff;for(const byte of bytes){n^=byte;for(let bit=0;bit<8;bit++)n=(n>>>1)^((n&1)?0xedb88320:0);}return(n^0xffffffff)>>>0;};
 const chunk=(type,data)=>{const name=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);name.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc(Buffer.concat([name,data])),data.length+8);return out;};
 const header=Buffer.from(input.subarray(16,29));header[9]=2;
 return Buffer.concat([input.subarray(0,8),chunk('IHDR',header),chunk('IDAT',deflateSync(rgb)),chunk('IEND',Buffer.alloc(0))]);
}

// Export the approved logo through the existing browser artwork workflow.
// Sources stay unchanged; only size, safe padding and file format vary.
const root=new URL('../',import.meta.url);
const source=async name=>'data:image/png;base64,'+(await readFile(new URL('public/brand/'+name,root))).toString('base64');
const wordmark=await source('agentibe-ai-wordmark-v2.png'),icon=await source('agentibe-ai-icon-v2.png');
const browser=await chromium.launch({headless:true,...(process.env.AGENTIBE_BROWSER_CHANNEL?{channel:process.env.AGENTIBE_BROWSER_CHANNEL}:{})});
async function save(path,bytes){const url=new URL(path,root);await mkdir(new URL('./',url),{recursive:true});await writeFile(url,bytes);}
try{
 const page=await browser.newPage(),exports=new Map();
 async function exportImage(src,width,{trim=false,jpeg=false,social=false,opaque=false,splash=false}={}){
  const key=JSON.stringify([src===icon?'icon':'wordmark',width,trim,jpeg,social,opaque,splash]);if(exports.has(key))return exports.get(key);
  const result=await page.evaluate(async({src,width,trim,jpeg,social,opaque,splash})=>{
   const image=new Image();image.src=src;await image.decode();
   let bounds={x:0,y:0,width:image.width,height:image.height};
   if(trim){const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const {data}=ctx.getImageData(0,0,c.width,c.height);let left=c.width,top=c.height,right=0,bottom=0;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(data[(y*c.width+x)*4+3]>32){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}bounds={x:left,y:top,width:right-left+1,height:bottom-top+1};}
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=splash?width:social?630:Math.round(width*bounds.height/bounds.width);const ctx=canvas.getContext('2d',{alpha:!jpeg&&!opaque});ctx.imageSmoothingQuality='high';
   if(splash){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,width);const w=width*.5,h=w*bounds.height/bounds.width;ctx.drawImage(image,bounds.x,bounds.y,bounds.width,bounds.height,(width-w)/2,(width-h)/2,w,h);}
   else if(social){ctx.fillStyle='#f5f7f1';ctx.fillRect(0,0,width,630);const w=900,h=w*bounds.height/bounds.width;ctx.drawImage(image,bounds.x,bounds.y,bounds.width,bounds.height,(width-w)/2,220,w,h);ctx.fillStyle='#073c31';ctx.font='26px Arial';ctx.textAlign='center';ctx.fillText('Your AI global market hub.',width/2,440);}
   else ctx.drawImage(image,bounds.x,bounds.y,bounds.width,bounds.height,0,0,canvas.width,canvas.height);
   return {data:canvas.toDataURL(jpeg?'image/jpeg':'image/png',.94).split(',')[1],width:canvas.width,height:canvas.height};
  },{src,width,trim,jpeg,social,opaque,splash});const data=Buffer.from(result.data,'base64'),value={...result,bytes:opaque?opaquePng(data):data};exports.set(key,value);return value;
 }
 const logo=await exportImage(wordmark,600,{trim:true});await save('public/agentibe-logo.png',logo.bytes);
 const square=await exportImage(icon,512);await save('public/agentibe-logo-icon.png',square.bytes);
 const favicon=await exportImage(icon,192);const svg='<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192"><title>Agentibe AI</title><image width="192" height="192" href="data:image/png;base64,'+favicon.bytes.toString('base64')+'"/></svg>\n';
 await save('public/icon.svg',svg);await save('extension/icon.svg',svg);
 for(const role of ['buyer','seller']){
  for(const size of [192,512])await save('public/icons/'+role+'-'+size+'.png',(await exportImage(icon,size)).bytes);
  for(const size of [16,32,48,128])await save('extensions/'+role+'/icons/icon'+size+'.png',(await exportImage(icon,size)).bytes);
  const native=await exportImage(icon,1024,{opaque:true});await save('mobile/'+role+'/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',native.bytes);await save('expo-preview/'+role+'/assets/icon.png',native.bytes);
  const launch=await exportImage(wordmark,2732,{trim:true,splash:true});for(const suffix of ['','-1','-2'])await save('mobile/'+role+'/ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732'+suffix+'.png',launch.bytes);
 }
 await save('public/agentibe-share.jpg',(await exportImage(wordmark,1200,{trim:true,jpeg:true,social:true})).bytes);
 console.log(JSON.stringify({wordmark:{width:logo.width,height:logo.height},icon:512,platforms:['website','PWA','Android source','iOS','Expo preview','Chrome/Edge','Firefox','email']}));
}finally{await browser.close();}
