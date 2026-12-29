import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
const axe=await readFile(new URL('../node_modules/axe-core/axe.min.js',import.meta.url),'utf8');

test.beforeEach(async({page,baseURL})=>{
 await page.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('agentibe.install-invitation.dismissed-until',String(Date.now()+86400000)));
});

test('homepage explains buyer control, supplier checkout, coverage and device-local history',async({page})=>{
 await page.goto('/');await expect(page.locator('.intro')).toContainText('buy directly');
 await expect(page.locator('.hero-availability')).toContainText('connected businesses');
 await expect(page.locator('main')).not.toContainText(/best-matching|in real time/);
 const payment=page.locator('#questions details').filter({hasText:'Where do I pay'});await payment.locator('summary').click();
 await expect(payment).toContainText("supplier's website");await expect(payment).toContainText("does not take the buyer's payment");
 const guest=page.locator('#questions details').filter({hasText:'Can I begin without registering'});await guest.locator('summary').click();
 await expect(guest).toContainText('first supplier search as a guest');await expect(guest).toContainText('not automatically synced');
 await expect(page.locator('.closing-account')).toContainText('this device');
});

test('supplier navigation opens the correct journey without duplicating the founding form',async({page})=>{
 await page.goto('/');const menu=page.getByRole('button',{name:/^Menu/});if(await menu.isVisible())await menu.click();
 await page.getByRole('navigation',{name:'Main navigation',exact:true}).getByRole('link',{name:'For suppliers',exact:true}).click();
 await expect(page.locator('#journey-seller-panel')).toBeVisible();await expect(page.locator('#journey-buyer-panel')).toBeHidden();
 await expect(page.locator('.founding-interest')).toHaveCount(0);
 await page.getByRole('button',{name:/Apply as a founding supplier/}).click();
 await expect(page.getByRole('dialog',{name:'Apply as a founding supplier',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Close',exact:true}).click();
 if(await menu.isVisible())await expect(menu).toHaveAttribute('aria-expanded','false');
});

test('homepage images and internal destinations load and no HTML page is marked as a download',async({page,baseURL})=>{
 await page.goto('/');await expect(page.locator('h1')).toHaveCount(1);
 const broken=await page.evaluate(async()=>{for(const image of document.images)image.loading='eager';await Promise.all([...document.images].map(image=>image.decode().catch(()=>{})));return [...document.images].filter(image=>!image.complete||!image.naturalWidth).map(image=>image.getAttribute('src'));});expect(broken).toEqual([]);
 const missingAnchors=await page.locator('a[href^="#"]').evaluateAll(links=>links.map(link=>link.getAttribute('href')).filter(href=>href.length<2||!document.getElementById(href.slice(1))));expect(missingAnchors).toEqual([]);
 const badDownloads=await page.locator('a[download]').evaluateAll(links=>links.filter(link=>!new URL(link.href).pathname.endsWith('.zip')).map(link=>link.href));expect(badDownloads).toEqual([]);
 const paths=await page.locator('a[href^="/"]').evaluateAll(links=>[...new Set(links.map(link=>link.getAttribute('href').split('#')[0]))]);
 for(const path of paths){const response=await page.request.get(baseURL+path,{maxRedirects:0});expect([200,301,302,303,307,308],path).toContain(response.status());}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});

test('footer exposes configured social destinations without disabled placeholder links',async({page})=>{
 let links=[];await page.route('**/api/public/social-links',route=>route.fulfill({json:{links}}));
 await page.goto('/');await expect(page.locator('.footer-social')).toBeHidden();
 links=[{id:'linkedin',url:'https://www.linkedin.com/company/example-test-only/'}];await page.reload();
 await expect(page.locator('.footer-social a')).toHaveCount(1);await expect(page.locator('.footer-social [aria-disabled=true]')).toHaveCount(0);
});

test('expanded FAQs and region controls remain accessible at narrow width and RTL',async({page})=>{
 await page.goto('/');await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('#questions details').evaluateAll(nodes=>nodes.forEach(node=>node.open=true));
 await page.route('**/review-axe.js',route=>route.fulfill({contentType:'text/javascript',body:axe}));await page.addScriptTag({url:'/review-axe.js'});
 const inspect=()=>page.evaluate(async()=>{const report=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});return report.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,detail:n.failureSummary}))}));});
 expect(await inspect()).toEqual([]);
 await page.getByRole('button',{name:'Language and location',exact:true}).click();await expect(page.getByRole('dialog',{name:'Language & location',exact:true})).toBeVisible();
 expect(await inspect()).toEqual([]);await page.getByRole('button',{name:'Close language and location',exact:true}).click();
 await page.evaluate(()=>document.documentElement.dir='rtl');expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
});
