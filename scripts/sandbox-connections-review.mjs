import {createSandboxJourney} from '../sandbox/ecommerce/journey.mjs';
import {methods} from '../sandbox/ecommerce/methods.mjs';
const fixtures=[];
try{
 for(const [index,method] of methods.entries()){
  const fixture=await createSandboxJourney({method});fixtures.push(fixture);
  await new Promise((resolve,reject)=>{fixture.app.once('error',reject);fixture.app.listen(43100+index,'127.0.0.1',resolve);});
  console.log('LOCAL SIMULATION '+method+': http://127.0.0.1:'+(43100+index)+'/buy');
 }
}catch(error){await Promise.all(fixtures.map(f=>f.close()));throw error;}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>Promise.all(fixtures.map(f=>f.close())).then(()=>process.exit(0)));
