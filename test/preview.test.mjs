import test from 'node:test';
import assert from 'node:assert/strict';
import { handlePreview } from '../scripts/dev-server.mjs';
async function request(url, method='GET') {
 const result={};await handlePreview({url,method},{writeHead(status,headers){result.status=status;result.headers=headers;},end(body){result.body=body?.toString()||'';}});return result;
}
test('preview handler serves screens and blocks source, secret paths and writes',async()=>{
 for(const path of ['/','/commerce','/mobile','/companion','/extension-preview','/display-checks']){const response=await request(path);assert.equal(response.status,200);assert.match(response.body,/Agentibe/i);}
 for(const path of ['/.env.local','/backend/src/accounts.mjs','/docs/private.md','/%2e%2e/.env.local'])assert.equal((await request(path)).status,404);
 assert.equal((await request('/admin-preview','POST')).status,405);assert.equal((await request('/admin-preview')).status,404);
 assert.equal((await request('/','HEAD')).body,'');
});

test('surface routes declare independent layouts',async()=>{for(const [path,surface] of [['/mobile','mobile'],['/companion','companion'],['/extension-preview','extension']]){const r=await request(path);assert.match(r.body,new RegExp('data-surface="'+surface+'"'));}assert.match((await request('/')).body,/data-surface="showcase"/);});

test('public showcase is separate from buying and has honest platform release links',async()=>{const page=await request('/');assert.match(page.body,/Meet you where you buy/);assert.doesNotMatch(page.body,/id="brief"|action="\/api\/search"/);assert.match(page.body,/buyer-workspace-preview-desktop\.png/);assert.match(page.body,/Open Buyer Bot/);assert.doesNotMatch(page.body,/id="try-brief"|id="demo-compare"/);assert.match(page.body,/Separate companion not yet released/);assert.match(page.body,/Google Play · coming soon/);assert.match(page.body,/App Store · coming soon/);assert.match((await request('/commerce')).body,/id="main"/);const download=await request('/downloads/agentibe-extension.zip');assert.equal(download.status,200);assert.equal(download.headers['Content-Type'],'application/zip');assert.equal(download.body.slice(0,2),'PK');});

test('runtime endpoint identifies the loaded assessment version',async()=>{const response=await request('/api/runtime');assert.equal(response.status,200);const data=JSON.parse(response.body);assert.equal(data.app,'Agentibe');assert.equal(data.assessmentVersion,'supplier-assessment-v9');});
