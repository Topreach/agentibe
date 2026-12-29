/** Keep project names stable because role fixtures use buyer/seller names. */
export function browserOptions(suite){
 const browserName=process.env.AGENTIBE_TEST_BROWSER||'chromium';
 if(!['chromium','firefox','webkit'].includes(browserName))throw Error('Choose chromium, firefox or webkit for AGENTIBE_TEST_BROWSER.');
 return {
  // Mocked API responses must not be bypassed by a controlling service worker.
  // The real worker is exercised separately against an HTTP fixture server.
  use:{browserName,headless:true,serviceWorkers:'block',trace:'retain-on-failure',screenshot:'only-on-failure',...(browserName==='chromium'&&process.env.AGENTIBE_BROWSER_CHANNEL?{channel:process.env.AGENTIBE_BROWSER_CHANNEL}:{})},
  outputDir:'./test-results/'+suite+'-'+browserName,
  reporter:[['list'],['html',{outputFolder:'playwright-report/'+suite+'-'+browserName,open:'never'}],['json',{outputFile:'test-results/'+suite+'-'+browserName+'.json'}]],
 };
}
