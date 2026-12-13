const {spawn}=require('node:child_process');
const path=require('node:path');
const role=process.argv[2];
if(!['buyer','seller'].includes(role))throw Error('Choose buyer or seller.');
const root=path.resolve(__dirname,'..'),cli=require.resolve('expo/bin/cli');
const args=process.argv.slice(3),port=args.includes('--port')?[]:['--port',role==='buyer'?'8087':'8088'];
const child=spawn(process.execPath,[cli,'start',path.join(root,role),'--go',...port,...args],{cwd:path.join(root,role),stdio:'inherit',env:{...process.env,EXPO_NO_TELEMETRY:'1',EXPO_OFFLINE:args.includes('--tunnel')?'0':'1'},windowsHide:true});
child.on('error',()=>{console.error('Expo could not start. Run npm ci in expo-preview.');process.exitCode=1;});
child.on('exit',code=>process.exitCode=code||0);
