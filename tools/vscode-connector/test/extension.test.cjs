const {test} = require('node:test');
const assert = require('node:assert/strict');
const {register} = require('../extension.cjs');
function fixture({trusted=true, folders=[{name:'shop',uri:{scheme:'file',fsPath:'/shop with spaces'}}], answer='Continue'}={}) {
  const commands = new Map(), executions=[], messages=[];
  const vscode = {
    workspace:{isTrusted:trusted,workspaceFolders:folders},
    commands:{registerCommand(name,fn){commands.set(name,fn);return {dispose(){}};}},
    window:{async showWarningMessage(message){messages.push(message);return answer;},showErrorMessage(message){messages.push(message);}},
    ProcessExecution:class {constructor(command,args,options){Object.assign(this,{command,args,options});}},
    Task:class {constructor(definition,scope,name,source,execution){Object.assign(this,{definition,scope,name,source,execution});}},
    TaskRevealKind:{Always:1},TaskPanelKind:{New:1},
    tasks:{onDidEndTask(){return {dispose(){}};},async executeTask(task){executions.push(task);}},
    Uri:{parse: value=>value},env:{openExternal: async()=>true}
  };
  register(vscode,{subscriptions:[],asAbsolutePath:name=>'/extension/'+name});
  return {commands,executions,messages};
}
test('untrusted workspace never starts an installer',async()=>{
  const f=fixture({trusted:false});await f.commands.get('agentibe.install')();assert.equal(f.executions.length,0);
});
test('cancelled confirmation and missing project never run',async()=>{
  for(const options of [{answer:undefined},{answer:'Cancel'},{folders:[]}]) {
    if (Object.hasOwn(options,'answer') && options.answer===undefined) options.answer='Cancel';
    const f=fixture(options);await f.commands.get('agentibe.install')();assert.equal(f.executions.length,0);
  }
});
test('installer uses argument boundaries and prevents duplicate tasks',async()=>{
  const f=fixture();await f.commands.get('agentibe.install')();await f.commands.get('agentibe.update')();
  assert.equal(f.executions.length,1);
  assert.equal(f.executions[0].execution.command,'node');
  assert.deepEqual(f.executions[0].execution.args,['/extension/bundle/node-init/cli.mjs','install','/shop with spaces']);
});
