import {approvedUrl} from '../../backend/src/connections/transport.mjs';
export function browserstackOrigin(value='https://agentibe.com'){
 const url=approvedUrl(value);if(url.pathname!=='/'||url.search)throw Error('Use a public HTTPS origin without a path or query.');return url.origin;
}
export function credentialState(env){
 const missing=['BROWSERSTACK_USERNAME','BROWSERSTACK_ACCESS_KEY'].filter(key=>typeof env[key]!=='string'||!env[key].trim()||/^(?:YOUR_USERNAME|YOUR_ACCESS_KEY|replace-me)$/i.test(env[key]));
 return {cloudReady:missing.length===0,missing};
}
export function validateCloudConfig(config){
 if(config?.framework!=='playwright'||!Array.isArray(config.platforms)||config.platforms.length!==1)throw Error('Initial cloud smoke uses one explicitly configured Playwright platform.');
 if(Object.hasOwn(config,'userName')||Object.hasOwn(config,'accessKey'))throw Error('Use private environment variables for BrowserStack credentials.');
 const platform=config.platforms[0];
 if(!['chrome','edge','playwright-firefox','playwright-webkit'].includes(platform.browserName)||!platform.os||!platform.osVersion)throw Error('Choose a supported explicit cloud browser/OS.');
 if(config.selfHeal!==false||config.video!==false||config.debug!==false||config.networkLogs!==false||config.consoleLogs!=='disable')throw Error('Keep the reviewed public-smoke logging and self-healing settings.');
 return config;
}
export function capabilities(config,env,{version,name}){
 validateCloudConfig(config);if(!credentialState(env).cloudReady)throw Error('BrowserStack credentials are not configured.');
 const p=config.platforms[0];
 return {os:p.os,os_version:p.osVersion,browser:p.browserName,browser_version:p.browserVersion||'latest',project:config.projectName,build:env.AGENTIBE_BROWSERSTACK_BUILD_NAME||config.buildName,name,
  'browserstack.username':env.BROWSERSTACK_USERNAME,'browserstack.accessKey':env.BROWSERSTACK_ACCESS_KEY,
  'client.playwrightVersion':version,'browserstack.local':false,'browserstack.debug':false,'browserstack.video':false,'browserstack.networkLogs':false,'browserstack.console':'disable',selfHeal:false};
}
