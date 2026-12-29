import {defineConfig} from '@playwright/test';
import {browserOptions} from './playwright.options.mjs';
const browser=browserOptions('pwa');
export default defineConfig({testDir:'./pwa-acceptance',...browser,timeout:60000,workers:1,use:{...browser.use,serviceWorkers:'allow'}});
