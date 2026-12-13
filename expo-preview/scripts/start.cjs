const {spawn}=require('node:child_process');const path=require('node:path');
const role=process.argv[2];if(!['buyer','seller'].includes(role))throw Error('Choose buyer or seller.');
const cli=require.resolve('expo/bin/cli');const child=spawn(process.execPath,[cli,'start','--go',...process.argv.slice(3)],{cwd:path.resolve(__dirname,'..'),stdio:'inherit',env:{...process.env,EXPO_PUBLIC_AGENTIBE_ROLE:role},windowsHide:true});child.on('error',()=>{console.error('Expo could not start. Run npm ci in expo-preview.');process.exitCode=1;});child.on('exit',code=>process.exitCode=code||0);
