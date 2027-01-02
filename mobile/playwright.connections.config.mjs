import {defineConfig} from '@playwright/test';
import {methods} from '../sandbox/ecommerce/methods.mjs';
export default defineConfig({testDir:'./connection-acceptance',workers:1,timeout:30000,
 use:{headless:true,serviceWorkers:'block',actionTimeout:7000,screenshot:'only-on-failure',trace:'retain-on-failure'},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}}],
 outputDir:'../work/sandbox-connections/results',reporter:[['list'],['json',{outputFile:'../work/sandbox-connections/report.json'}]],
 webServer:{command:'node ../scripts/sandbox-connections-review.mjs',url:'http://127.0.0.1:'+(43100+methods.length-1)+'/buy',timeout:60000,reuseExistingServer:false}});
