const {spawnSync}=require('node:child_process'),path=require('node:path');
const cli=require.resolve('expo/bin/cli');
for(const role of ['buyer','seller']){const result=spawnSync(process.execPath,[cli,'export','--platform','ios','--output-dir',path.resolve(__dirname,'../dist-ios',role)],{cwd:path.resolve(__dirname,'..',role),stdio:'inherit',windowsHide:true});if(result.status!==0)process.exit(result.status||1);}
