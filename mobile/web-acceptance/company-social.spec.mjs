import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');
const profiles=[['facebook','https://www.facebook.com/agentibe-fixture'],['instagram','https://www.instagram.com/agentibe-fixture/'],['linkedin','https://www.linkedin.com/company/agentibe-fixture/'],['youtube','https://www.youtube.com/@agentibe-fixture'],['x','https://x.com/agentibe-fixture'],['tiktok','https://www.tiktok.com/@agentibe-fixture'],['threads','https://www.threads.com/@agentibe-fixture'],['whatsapp','https://www.whatsapp.com/channel/agentibe-fixture']].map(([id,url])=>({id,url}));
test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
});
test('all configured platforms are visible and follow saved settings without loading social trackers',async({page},info)=>{
 let current=profiles;const external=[];page.on('request',r=>{if(new URL(r.url()).origin!==new URL(info.project.use.baseURL||'http://127.0.0.1:4192').origin)external.push(r.url());});
 await page.route('**/api/public/social-links',route=>route.fulfill({json:{links:current}}));
 await page.goto('/');await expect(page.locator('main > section:last-child')).toHaveAttribute('id','follow-agentibe');const menu=page.locator('.menu-toggle');if(await menu.isVisible())await menu.click();await page.locator('#site-nav a[href="#follow-agentibe"]').click();
 const section=page.locator('#follow-agentibe'),nav=section.locator('[data-company-social-home]');await expect(section).toBeInViewport();await expect(nav.locator('a')).toHaveCount(8);await expect(page.locator('.footer-social a')).toHaveCount(8);
 for(const p of profiles){const link=nav.locator('[data-social-platform="'+p.id+'"]');await expect(link).toHaveAttribute('href',p.url);await expect(link).toHaveAttribute('target','_blank');await expect(link).toHaveAttribute('rel','noopener noreferrer');await expect(link).toBeVisible();}
 await page.route('**/social-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));await page.addScriptTag({url:'/social-axe.js'});
 const violations=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});expect(violations).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);expect(external).toEqual([]);
 await section.screenshot({path:fileURLToPath(new URL('../../work/homepage-social-'+info.project.name+'.png',import.meta.url))});
 current=profiles.slice(0,2);await page.evaluate(()=>dispatchEvent(new Event('focus')));await expect(nav.locator('a')).toHaveCount(2);await expect(nav.locator('.company-social-unconfigured')).toHaveCount(6);await expect(page.locator('.footer-social a')).toHaveCount(2);
});
test('empty and unavailable settings remain honest and a retry publishes only safe links',async({page})=>{
 let mode='empty';await page.route('**/api/public/social-links',route=>mode==='error'?route.fulfill({status:503,json:{links:[]}}):route.fulfill({json:{links:mode==='empty'?[]:[profiles[0],profiles[0],{id:'instagram',url:'https://instagram.com.attacker.example/account'},{id:'x',url:'javascript:alert(1)'},{id:'linkedin',url:'https://user:password@www.linkedin.com/company/example'}]}}));
 await page.goto('/#follow-agentibe');const section=page.locator('#follow-agentibe');await expect(section.locator('[data-social-status]')).toContainText('as they become available');await expect(section.locator('[data-company-social-home] a')).toHaveCount(0);await expect(section.locator('.company-social-unconfigured')).toHaveCount(8);await expect(section.locator('.company-social-unconfigured').first()).toHaveAttribute('aria-disabled','true');await expect(section.locator('.company-social-unconfigured').first()).toContainText('Coming soon');await expect(section.locator('a[href="/contact"]')).toBeVisible();await expect(page.locator('.footer-social')).toBeHidden();
 mode='error';await page.reload();await expect(section.locator('[data-social-status]')).toContainText('temporarily unavailable');mode='safe';await section.getByRole('button',{name:'Reload social links'}).click();await expect(section.locator('[data-company-social-home] a')).toHaveCount(1);await expect(section.locator('[data-social-status]')).toBeHidden();
});
