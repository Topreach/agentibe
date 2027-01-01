import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./paystack-acceptance',workers:1,timeout:30000,
 use:{baseURL:'http://127.0.0.1:4192',headless:true,serviceWorkers:'block',actionTimeout:7000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}}],
 outputDir:'../work/paystack-settings/results',reporter:[['list'],['json',{outputFile:'../work/paystack-settings/report.json'}]],
 webServer:{command:'node ../scripts/web-review-server.mjs',url:'http://127.0.0.1:4192',reuseExistingServer:false}});
