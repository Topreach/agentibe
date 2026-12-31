import {defineConfig} from '@playwright/test';
import {browserstackOrigin} from './scripts/browserstack-policy.mjs';
const baseURL=browserstackOrigin(process.env.AGENTIBE_BROWSERSTACK_ORIGIN||'https://agentibe.com');
export default defineConfig({
 testDir:'./browserstack-acceptance',timeout:180000,workers:1,retries:0,
 use:{baseURL,headless:true,serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},
 reporter:[['list'],['json',{outputFile:'browserstack-artifacts/public-smoke.json'}]],
 outputDir:'browserstack-artifacts/results',
 projects:[{name:'live-public-desktop',use:{viewport:{width:1440,height:900}}},{name:'live-public-phone-layout',use:{viewport:{width:320,height:740}}}],
});
