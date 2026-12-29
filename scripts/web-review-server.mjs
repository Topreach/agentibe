import {createPreviewServer} from './dev-server.mjs';
const server=createPreviewServer();
server.listen(4192,'127.0.0.1',()=>console.log('Isolated web acceptance server: 4192'));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>process.exit(0)));
