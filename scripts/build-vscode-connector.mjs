import {mkdir, copyFile, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'supplier-connectors/node');
const target = join(root, 'tools/vscode-connector');
await mkdir(join(target, 'bundle/node-init'), {recursive:true});
for (const name of ['cli.mjs','lifecycle.mjs','npm-location.mjs','terminal-auth.mjs','package.json','README.md']) {
  await copyFile(join(source,'node-init',name),join(target,'bundle/node-init',name));
}
const runtime = JSON.parse(await readFile(join(source,'node-connector/package.json'),'utf8'));
const runtimeFile = `agentibe-plugin-${runtime.version}.tgz`;
const bytes = await readFile(join(source,runtimeFile));
await copyFile(join(source,runtimeFile),join(target,'bundle',runtimeFile));
await writeFile(join(target,'bundle/release.json'), JSON.stringify({version:runtime.version,runtimeFile,sha256:createHash('sha256').update(bytes).digest('hex')},null,2)+'\n');
await copyFile(join(root,'public/agentibe-logo-icon.png'),join(target,'icon.png'));
console.log('Prepared VS Code connector bundle. Marketplace publication has not been performed.');
