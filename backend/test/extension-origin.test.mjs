import test from 'node:test';
import assert from 'node:assert/strict';
import {extensionIdentity,isExtensionOrigin} from '../src/extension-origin.mjs';
test('extension identities distinguish Chrome IDs from the Firefox installation origin',()=>{
 const firefox='moz-extension://12345678-1234-1234-1234-123456789abc';assert.ok(isExtensionOrigin(firefox));assert.ok(isExtensionOrigin('chrome-extension://'+'a'.repeat(32)));assert.ok(!isExtensionOrigin('https://evil.example'));assert.ok(!isExtensionOrigin('moz-extension://invalid'));
 assert.equal(extensionIdentity({extensionId:'agentibe-seller@agentibe.com',extensionOrigin:firefox},firefox).browser,'firefox');
 assert.throws(()=>extensionIdentity({extensionId:'other@agentibe.com',extensionOrigin:firefox},firefox));assert.throws(()=>extensionIdentity({extensionId:'a'.repeat(32),extensionOrigin:firefox},firefox));assert.throws(()=>extensionIdentity({extensionId:'agentibe-seller@agentibe.com',extensionOrigin:firefox},'https://evil.example'));
});
