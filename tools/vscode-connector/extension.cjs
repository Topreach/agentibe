function register(vscode, context) {
  let running = false;
  for (const operation of ['install', 'doctor', 'update', 'uninstall']) {
    context.subscriptions.push(vscode.commands.registerCommand(`agentibe.${operation}`, async () => {
      if (!vscode.workspace.isTrusted) return vscode.window.showWarningMessage('Trust this workspace before running the Agentibe installer.');
      if (running) return vscode.window.showWarningMessage('An Agentibe task is already running. Finish it before starting another.');
      const folders = (vscode.workspace.workspaceFolders || []).filter(folder => folder.uri.scheme === 'file');
      if (!folders.length) return vscode.window.showWarningMessage('Open the website project folder first.');
      const folder = folders.length === 1 ? folders[0] : await vscode.window.showQuickPick(folders.map(folder => ({label: folder.name, description: folder.uri.fsPath, folder}))).then(item => item?.folder);
      if (!folder) return;
      const message = operation === 'doctor'
        ? 'Run the local connector check? This does not verify the deployed website.'
        : `Run Agentibe ${operation} in ${folder.uri.fsPath}? The guided installer can change connector files and npm dependencies. Review your Git changes first. Node.js 22+ and npm are required. Deployment and the dashboard connection test remain separate.`;
      if (await vscode.window.showWarningMessage(message, {modal: true}, 'Continue') !== 'Continue') return;
      const execution = new vscode.ProcessExecution('node', [context.asAbsolutePath('bundle/node-init/cli.mjs'), operation, folder.uri.fsPath], {cwd: folder.uri.fsPath});
      const task = new vscode.Task({type: 'agentibe', operation}, folder, `Agentibe ${operation}`, 'Agentibe', execution, []);
      task.presentationOptions = {reveal: vscode.TaskRevealKind.Always, panel: vscode.TaskPanelKind.New, focus: true};
      running = true;
      let listener;
      try {
        listener = vscode.tasks.onDidEndTask(event => {if (event.execution.task === task) {running = false; listener.dispose();}});
        context.subscriptions.push(listener);
        await vscode.tasks.executeTask(task);
      } catch {
        running = false;
        listener?.dispose();
        vscode.window.showErrorMessage('Unable to start Agentibe. Check that Node.js 22+ and npm are available in this VS Code environment.');
      }
    }));
  }
  for (const [command, url] of [['wordpress', 'https://agentibe.com/supplier/connect-wordpress'], ['dashboard', 'https://agentibe.com/supplier/dashboard']]) {
    context.subscriptions.push(vscode.commands.registerCommand(`agentibe.${command}`, () => vscode.env.openExternal(vscode.Uri.parse(url))));
  }
}
exports.activate = context => register(require('vscode'), context);
exports.register = register;
