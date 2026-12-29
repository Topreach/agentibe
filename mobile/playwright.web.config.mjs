import {defineConfig} from '@playwright/test';
import {browserOptions} from './playwright.options.mjs';
const browser=browserOptions('web');
export default defineConfig({
  testDir:'./web-acceptance',...browser,timeout:30000,workers:1,
  use:{baseURL:'http://127.0.0.1:4192',...browser.use},
  projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'phone',use:{viewport:{width:390,height:844}}},{name:'small-phone',use:{viewport:{width:320,height:740}}}],
  webServer:{command:'node ../scripts/web-review-server.mjs',url:'http://127.0.0.1:4192',reuseExistingServer:false},
});
