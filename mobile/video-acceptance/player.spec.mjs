import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{
 await page.goto('/buy');
 await page.evaluate(()=>{document.getElementById('main').replaceChildren();});
});
async function mount(page,url){await page.evaluate(url=>mountBuyerVideo(document.getElementById('main'),{type:'video',url,caption:'Sandbox service demonstration'},{title:'Fictional service',category:'services'}),url);}
test('silent synthetic supplier video loads on request and plays with native controls',async({page},testInfo)=>{
 // Generate original silent video frames locally; no music or external recording.
 const clip=await page.evaluate(async()=>{
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;const ctx=canvas.getContext('2d');
  const stream=canvas.captureStream(10),recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'}),parts=[];
  recorder.ondataavailable=e=>parts.push(e.data);const stopped=new Promise(r=>recorder.onstop=r);recorder.start();
  for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#216b45':'#14392b';ctx.fillRect(0,0,320,180);ctx.fillStyle='#ccfa70';ctx.fillRect(20+i*20,60,40,60);await new Promise(r=>setTimeout(r,100));}
  recorder.stop();await stopped;stream.getTracks().forEach(t=>t.stop());return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
 });
 let requests=0;
 await page.route('https://media.supplier.example/demo.webm',async route=>{requests++;await route.fulfill({contentType:'video/webm',headers:{'access-control-allow-origin':'*'},body:Buffer.from(clip)});});
 await mount(page,'https://media.supplier.example/demo.webm');expect(requests).toBe(0);await expect(page.locator('video')).toHaveCount(0);
 await page.getByRole('button',{name:'Load supplier video',exact:true}).click();const player=page.locator('video');
 await expect(player).toHaveAttribute('controls','');await expect(player).toHaveAttribute('preload','none');
 await player.evaluate(video=>{video.muted=true;return video.play();});
 await expect.poll(()=>player.evaluate(video=>video.currentTime)).toBeGreaterThan(0.1);expect(requests).toBeGreaterThan(0);
 await page.screenshot({path:testInfo.outputPath('supplier-video-player.png')});
 await page.getByRole('button',{name:'Close video',exact:true}).click();await expect(page.locator('video')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
test('YouTube and Vimeo embeds load only after click and close removes the frame',async({page})=>{
 let requests=0;
 await page.route(/https:\/\/(www\.youtube-nocookie\.com|player\.vimeo\.com)\/.*/,async route=>{requests++;await route.fulfill({contentType:'text/html',body:'<!doctype html><title>Sandbox embedded player</title><p>Fictional provider frame</p>'});});
 for(const url of ['https://youtu.be/abcdefghijk','https://vimeo.com/12345678']){
  await page.evaluate(()=>document.getElementById('main').replaceChildren());const before=requests;await mount(page,url);expect(requests).toBe(before);
  await page.getByRole('button',{name:'Load supplier video',exact:true}).click();const frame=page.locator('.buyer-video-frame iframe');await expect(frame).toHaveCount(1);await expect.poll(()=>requests).toBeGreaterThan(before);
  await expect(frame).toHaveAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
  await page.getByRole('button',{name:'Close video',exact:true}).click();await expect(frame).toHaveCount(0);
 }
});
test('broken and unsupported videos keep a source link; unsafe URLs produce no player',async({page})=>{
 await page.route('https://media.supplier.example/missing.mp4',r=>r.fulfill({status:404,body:'Not found'}));
 await mount(page,'https://media.supplier.example/missing.mp4');await page.getByRole('button',{name:'Load supplier video',exact:true}).click();
 await page.locator('video').evaluate(video=>video.load());await expect(page.getByRole('status').filter({hasText:'could not be played here'})).toBeVisible();
 await expect(page.getByRole('link',{name:/Open video on supplier source/})).toBeVisible();
 await page.evaluate(()=>document.getElementById('main').replaceChildren());await mount(page,'https://media.supplier.example/stream.m3u8');await expect(page.locator('.buyer-supplier-video')).toContainText('requires its own video player');await expect(page.locator('.buyer-supplier-video button')).toHaveCount(0);
 await page.evaluate(()=>document.getElementById('main').replaceChildren());await mount(page,'javascript:alert(1)');await expect(page.locator('.buyer-supplier-video')).toHaveCount(0);
});
