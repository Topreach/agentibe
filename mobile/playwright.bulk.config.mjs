import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./bulk-acceptance',workers:1,timeout:45000,
 use:{headless:true,serviceWorkers:'block',actionTimeout:8000,trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}}],
 outputDir:'../work/bulk-rfq/results',reporter:[['list'],['json',{outputFile:'../work/bulk-rfq/report.json'}]]});
