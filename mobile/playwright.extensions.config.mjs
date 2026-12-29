import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./extension-acceptance',timeout:45000,workers:1,outputDir:'test-results/extensions-chromium',reporter:[['list'],['html',{outputFolder:'playwright-report/extensions-chromium',open:'never'}],['json',{outputFile:'test-results/extensions-chromium.json'}]],projects:[{name:'buyer'},{name:'seller'}]});
