import {createServer} from 'node:http';
import {createAgentibeHandler} from './index.mjs';
import {createNodeMiddleware} from './node.mjs';
import {createChatbotSource} from './chatbot-source.mjs';
import {findCandidates,catalogue} from './business-source.mjs';

const source=createChatbotSource({website:process.env.AGENTIBE_WEBSITE,findCandidates,catalogue});
const handler=createAgentibeHandler({siteId:process.env.AGENTIBE_SITE_ID,apiKey:process.env.AGENTIBE_API_KEY,source,timeoutMs:6500});
const port=Number(process.env.PORT||4320);
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Choose a valid port.');
createServer(createNodeMiddleware(handler)).listen(port,'127.0.0.1',()=>console.log('Read-only chatbot bridge running behind your HTTPS reverse proxy.'));
