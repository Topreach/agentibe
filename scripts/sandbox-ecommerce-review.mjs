import {createSandboxJourney} from '../sandbox/ecommerce/journey.mjs';
const fixture=await createSandboxJourney();
fixture.app.listen(4198,'127.0.0.1',()=>console.log('Fictional ecommerce image test: buyer http://127.0.0.1:4198/buy; shop '+fixture.shopLocal));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>fixture.close().then(()=>process.exit(0)));
