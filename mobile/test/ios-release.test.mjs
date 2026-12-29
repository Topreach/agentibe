import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {iosReleaseConfiguration} from '../src/ios-release-policy.mjs';
test('iOS unsigned archive has explicit role/version and cannot imply a signed store package',()=>{
  assert.deepEqual(iosReleaseConfiguration({},'buyer',resolve('.'),{unsigned:true}),{role:'buyer',applicationId:'com.agentibe.buyer',version:'0.1.4',build:'5',unsigned:true});
  for(const role of ['admin','../seller',''])assert.throws(()=>iosReleaseConfiguration({},role,resolve('.'),{unsigned:true}));
  for(const value of ['4','0','5;upload','9999999999'])assert.throws(()=>iosReleaseConfiguration({AGENTIBE_IOS_BUILD_NUMBER:value},'seller',resolve('.'),{unsigned:true}));
});
test('signed iOS export requires a team and external regular export-options file',()=>{
  const repository=resolve('repository'),outside=resolve('private/ExportOptions.plist'),inside=resolve(repository,'ExportOptions.plist'),helpers={realpath:path=>path,stat:()=>({isFile:()=>true,isSymbolicLink:()=>false})};
  assert.throws(()=>iosReleaseConfiguration({},'buyer',repository));
  assert.throws(()=>iosReleaseConfiguration({AGENTIBE_IOS_TEAM_ID:'ABCDE12345',AGENTIBE_IOS_EXPORT_OPTIONS:inside},'buyer',repository,helpers));
  assert.equal(iosReleaseConfiguration({AGENTIBE_IOS_TEAM_ID:'ABCDE12345',AGENTIBE_IOS_EXPORT_OPTIONS:outside},'seller',repository,helpers).applicationId,'com.agentibe.seller');
});
