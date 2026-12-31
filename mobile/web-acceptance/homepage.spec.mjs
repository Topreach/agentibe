import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');

test.beforeEach(async({page,baseURL})=>{
  await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
});
async function accessible(page){
  await page.route('**/review-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({url:'/review-axe.js'});
  const issues=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}));});
  expect(issues).toEqual([]);
}
test('homepage places a visitor-controlled overview after the original hero and preserves role controls',async({page})=>{
 const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/');
 await expect(page.locator('h1')).toContainText('market hub');
 await expect(page.locator('.hero + #agentibe-overview')).toBeVisible();
 await expect(page.locator('#overview-video')).toHaveAttribute('preload','none');
 await expect(page.locator('#overview-video')).not.toHaveAttribute('autoplay',/.*/);
 await expect(page.locator('.commerce-diagram, .flow-demo, #try-brief')).toHaveCount(0);
 await expect(page.locator('.buyer-product-preview')).toHaveCount(0);
 await page.locator('.process-role-details>summary').click();
 const buyers=page.getByRole('tab',{name:'For buyers',exact:true});await buyers.focus();await page.keyboard.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'For sellers',exact:true})).toBeFocused();
 await expect(page.locator('#journey-seller-panel')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 expect(errors).toEqual([]);
});

test('overview loads on request, plays, seeks and exposes captions and real destinations',async({page},testInfo)=>{
 const submitted=[],media=[];page.on('request',r=>{const path=new URL(r.url()).pathname;if(['/api/search','/api/buyer-chat'].includes(path))submitted.push(path);if(path.endsWith('.mp4'))media.push(path);});
 await page.goto('/');await expect(page.locator('[data-play-overview]')).toBeVisible();expect(media).toEqual([]);
 const section=page.locator('#agentibe-overview');await section.scrollIntoViewIfNeeded();await expect(page.getByRole('complementary',{name:'Install Agentibe'})).toHaveCount(0);
 await page.getByRole('button',{name:/Watch how Agentibe works/}).click();await expect.poll(()=>page.locator('#overview-video').evaluate(v=>!v.paused&&v.readyState>=2)).toBe(true);
 await expect(page.locator('[data-play-overview]')).toBeHidden();
 const info=await page.locator('#overview-video').evaluate(async v=>{v.pause();v.currentTime=55;await new Promise(r=>v.addEventListener('seeked',r,{once:true}));return {duration:v.duration,width:v.videoWidth,languages:[...v.textTracks].map(track=>track.language)};});
 // Source-file resolution is checked independently in overview-media.test.mjs.
 // Browser playback must expose a nonzero frame; some engines report the scaled output dimensions.
 expect(info.duration).toBeGreaterThan(74);expect(info.duration).toBeLessThan(76);expect(info.width).toBeGreaterThan(0);expect(info.languages).toEqual(['en','ar']);
 await expect(section.getByRole('link',{name:'Start a Buying Request'})).toHaveAttribute('href','/buy');await expect(section.getByRole('link',{name:'Connect Your Business'})).toHaveAttribute('href','/supply');await expect(section.getByRole('link',{name:'Supplier setup guides'})).toHaveAttribute('href','/supplier/api-guide');
 await section.locator('summary').click();await expect(section.getByRole('heading',{name:'For suppliers',exact:true})).toBeVisible();
 await accessible(page);await section.screenshot({path:fileURLToPath(new URL('../../work/homepage-video-'+testInfo.project.name+'.png',import.meta.url))});expect(submitted).toEqual([]);
});

test('an unavailable overview leaves the transcript and buyer/supplier links usable',async({page})=>{
 await page.route('**/media/agentibe-overview-v2.mp4',route=>route.fulfill({status:503,body:'Unavailable'}));
 await page.goto('/');await page.getByRole('button',{name:/Watch how Agentibe works/}).click();
 await expect(page.locator('[data-overview-status]')).toBeVisible();
 await page.locator('.overview-transcript>summary').click();await expect(page.locator('.overview-transcript')).toContainText('verify your email');
 await expect(page.locator('.overview-actions a[href="/buy"]')).toBeVisible();await expect(page.locator('.overview-actions a[href="/supply"]')).toBeVisible();
});

test('install invitation respects engagement and dismissal, with a permanent manual entry',async({page})=>{
  await page.goto('/');await expect(page.locator('.agentibe-install-invitation')).toHaveCount(0);
  await page.evaluate(()=>scrollTo(0,document.querySelector('#confidence').offsetTop));
  const card=page.getByRole('complementary',{name:'Install Agentibe'});await expect(card).toBeVisible();
  await accessible(page);await card.getByRole('button',{name:'Not now',exact:true}).click();await expect(card).toHaveCount(0);
  const until=await page.evaluate(()=>Number(localStorage.getItem('agentibe.install-invitation.dismissed-until')));expect(until).toBeGreaterThan(Date.now()+6*86400000);
  await page.reload();await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await expect(card).toHaveCount(0);
  await page.goto('/apps');await page.getByRole('button',{name:'Install Agentibe',exact:true}).click();await expect(card).toBeVisible();
  await card.getByRole('button',{name:'Not now',exact:true}).click();
  await page.evaluate(()=>dispatchEvent(new Event('appinstalled')));
  await expect(page.getByRole('button',{name:'Already installed',exact:true})).toBeDisabled();
});
test('platform selector and public destinations remain usable',async({page})=>{
  await page.goto('/');
  for(const name of ['Extension','Android','iPhone','Web browser']){
    await page.getByRole('tab',{name,exact:true}).click();
    await expect(page.locator('.platform-grid>article:visible')).toHaveCount(1);
  }
  for(const path of ['/apps','/privacy','/terms','/account-deletion','/contact']){
    const response=await page.goto(path);expect(response.status()).toBe(200);await expect(page.locator('h1')).toHaveCount(1);
  }
});
