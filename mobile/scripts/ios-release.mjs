import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {iosReleaseConfiguration} from '../src/ios-release-policy.mjs';

const [role,flag]=process.argv.slice(2);
if(process.argv.length>4||flag&&flag!=='--unsigned')throw Error('Use npm run ios:release -- <buyer|seller> [--unsigned].');
const mobile=resolve(import.meta.dirname,'..'),repository=resolve(mobile,'..'),config=iosReleaseConfiguration(process.env,role,repository,{unsigned:flag==='--unsigned'});
if(process.platform!=='darwin')throw Error('iOS archives require macOS and Xcode. Use the hosted iOS verification job for unsigned archives.');
function command(binary,args,{capture=false}={}){
  const result=spawnSync(binary,args,{encoding:'utf8',stdio:capture?'pipe':'inherit'});
  if(result.error||result.status!==0)throw Error('iOS archive/export verification failed: '+binary+'. Inspect the Xcode build output.');
  return result.stdout;
}
function plist(path){return JSON.parse(command('/usr/bin/plutil',['-convert','json','-o','-',path],{capture:true}));}
if(!config.unsigned){
  const options=plist(config.exportOptions);
  if(options.destination!=='export'||options.method!=='app-store-connect'||options.teamID!==config.teamId)throw Error('Export options must select app-store-connect, destination export and the configured team. Upload is not supported by this script.');
}
const parent=join(mobile,role,'ios/build');mkdirSync(parent,{recursive:true});
const output=mkdtempSync(join(parent,'release-')),archive=join(output,'App.xcarchive');
const args=['-project',join(mobile,role,'ios/App/App.xcodeproj'),'-scheme','App','-configuration','Release','-destination','generic/platform=iOS','-archivePath',archive,'MARKETING_VERSION='+config.version,'CURRENT_PROJECT_VERSION='+config.build];
args.push(...(config.unsigned?['CODE_SIGNING_ALLOWED=NO']:['DEVELOPMENT_TEAM='+config.teamId]));
command('/usr/bin/xcodebuild',[...args,'archive']);
const app=join(archive,'Products/Applications/App.app'),info=plist(join(app,'Info.plist'));
if(info.CFBundleIdentifier!==config.applicationId||info.CFBundleShortVersionString!==config.version||String(info.CFBundleVersion)!==config.build)throw Error('Archived app identity/version mismatch.');
const report={applicationId:config.applicationId,version:config.version,build:config.build,unsigned:config.unsigned,archive,storeApprovalVerified:false,uploaded:false};
if(!config.unsigned){
  command('/usr/bin/codesign',['--verify','--deep','--strict',app]);
  const exported=join(output,'export');command('/usr/bin/xcodebuild',['-exportArchive','-archivePath',archive,'-exportPath',exported,'-exportOptionsPlist',config.exportOptions]);
  const ipas=readdirSync(exported).filter(name=>name.endsWith('.ipa'));if(ipas.length!==1)throw Error('Expected exactly one exported IPA.');
  const ipa=join(exported,ipas[0]),inspection=join(output,'export-inspection');mkdirSync(inspection);
  command('/usr/bin/unzip',['-q',ipa,'-d',inspection]);
  const apps=readdirSync(join(inspection,'Payload')).filter(name=>name.endsWith('.app'));if(apps.length!==1)throw Error('Expected one exported application.');
  const exportedApp=join(inspection,'Payload',apps[0]);command('/usr/bin/codesign',['--verify','--deep','--strict',exportedApp]);
  const exportedInfo=plist(join(exportedApp,'Info.plist'));if(exportedInfo.CFBundleIdentifier!==config.applicationId||String(exportedInfo.CFBundleVersion)!==config.build)throw Error('Exported application identity mismatch.');
  Object.assign(report,{ipa,sha256:createHash('sha256').update(readFileSync(ipa)).digest('hex')});
}
writeFileSync(join(output,'release-verification.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
