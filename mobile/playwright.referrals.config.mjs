import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./referral-acceptance',workers:1,timeout:45000,
 use:{baseURL:'http://127.0.0.1:4196',headless:true,serviceWorkers:'block',actionTimeout:10000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}}],
 outputDir:'../work/referrals/results',reporter:[['list']],
 webServer:{command:'node ../scripts/referral-review-server.mjs',url:'http://127.0.0.1:4196',reuseExistingServer:false}});
