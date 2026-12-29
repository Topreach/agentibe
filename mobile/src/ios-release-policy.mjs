import {isAbsolute,relative,resolve} from 'node:path';
import {realpathSync,lstatSync} from 'node:fs';

export function iosReleaseConfiguration(env,role,repository,{unsigned=false,realpath=realpathSync,stat=lstatSync}={}){
  if(!['buyer','seller'].includes(role))throw Error('Choose buyer or seller.');
  const version=env.AGENTIBE_IOS_VERSION_NAME||'0.1.4',build=env.AGENTIBE_IOS_BUILD_NUMBER||'5';
  if(!/^\d+\.\d+\.\d+$/.test(version)||!/^\d{1,9}$/.test(build)||Number(build)<5)throw Error('Use a numeric release version and build number of at least 5, higher than the last store upload.');
  const config={role,applicationId:'com.agentibe.'+role,version,build,unsigned};
  if(unsigned)return config;
  if(!/^[A-Z0-9]{10}$/.test(env.AGENTIBE_IOS_TEAM_ID||''))throw Error('Set the Apple developer team ID.');
  const file=env.AGENTIBE_IOS_EXPORT_OPTIONS;
  if(!file||!isAbsolute(file))throw Error('Set an absolute path to reviewed Xcode export options outside the repository.');
  if(stat(file).isSymbolicLink()||!stat(file).isFile())throw Error('Export options must be a regular file.');
  const path=realpath(file),part=relative(realpath(resolve(repository)),path);
  if(!part||!part.startsWith('..')&&!isAbsolute(part))throw Error('Keep signing configuration outside the repository.');
  return {...config,teamId:env.AGENTIBE_IOS_TEAM_ID,exportOptions:path};
}
