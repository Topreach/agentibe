import {defineConfig} from '@playwright/test';
import {browserOptions} from './playwright.options.mjs';
const browser=browserOptions('mobile');
export default defineConfig({testDir:'./accessibility',...browser,timeout:30000,fullyParallel:false,workers:1,use:{...browser.use,viewport:{width:384,height:748}},projects:[{name:'buyer',use:{baseURL:'http://127.0.0.1:4185'}},{name:'seller',use:{baseURL:'http://127.0.0.1:4186'}}],webServer:[{command:'node scripts/accessibility-server.mjs buyer 4185',url:'http://127.0.0.1:4185',reuseExistingServer:false},{command:'node scripts/accessibility-server.mjs seller 4186',url:'http://127.0.0.1:4186',reuseExistingServer:false}]});
