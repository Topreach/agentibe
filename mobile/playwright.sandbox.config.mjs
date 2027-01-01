import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./sandbox-acceptance',workers:1,timeout:45000,
 use:{baseURL:'http://127.0.0.1:4198',headless:true,serviceWorkers:'block',screenshot:'only-on-failure',trace:'retain-on-failure'},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}}],
 outputDir:'../work/sandbox-ecommerce/results',reporter:[['list'],['json',{outputFile:'../work/sandbox-ecommerce/report.json'}]],
 webServer:{command:'node ../scripts/sandbox-ecommerce-review.mjs',url:'http://127.0.0.1:4198',reuseExistingServer:false}});
