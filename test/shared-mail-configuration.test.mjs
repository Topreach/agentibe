import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,chmod,rm,realpath} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes,randomUUID} from 'node:crypto';
import {readSharedKeyRing,createSharedSmtpSender} from '../backend/src/shared/mail-configuration.mjs';
const env={AGENTIBE_ACCOUNT_MAIL_ENABLED:'1',AGENTIBE_SMTP_HOST:'smtp.example.com',AGENTIBE_SMTP_PORT:'587',AGENTIBE_SMTP_FROM:'Agentibe <support@example.com>',AGENTIBE_SMTP_USER:'fixture-user',AGENTIBE_SMTP_PASSWORD:'fixture-password',AGENTIBE_PUBLIC_ORIGIN:'https://agentibe.example'};
test('SMTP delivery is disabled unless explicitly enabled and TLS verification cannot be disabled by configuration',()=>{
 assert.equal(createSharedSmtpSender({env:{}}),null);let options;
 const sender=createSharedSmtpSender({env,transportFactory:input=>{options=input;return {sendMail:async()=>{},close(){}};}});
 assert.equal(options.requireTLS,true);assert.equal(options.secure,false);assert.equal(options.tls.rejectUnauthorized,true);assert.equal(options.logger,false);assert.equal(options.maxConnections,2);sender.close();
 assert.throws(()=>createSharedSmtpSender({env:{...env,AGENTIBE_SMTP_HOST:'https://smtp.example.com'}}));
 assert.throws(()=>createSharedSmtpSender({env:{...env,AGENTIBE_SMTP_PASSWORD:''}}));
 assert.throws(()=>createSharedSmtpSender({env:{...env,AGENTIBE_PUBLIC_ORIGIN:'http://agentibe.example'}}));
});
test('SMTP envelopes use stable message IDs, never permit file/URL attachments and honour cancellation before sending',async()=>{
 const sent=[],sender=createSharedSmtpSender({env,transportFactory:()=>({sendMail:async input=>sent.push(input),close(){}})}),id=randomUUID(),message={to:'owner@example.com',subject:'Verify your company email',text:'Fixture mail body.'};
 await sender.send(message,{idempotencyKey:id});await sender.send(message,{idempotencyKey:id});assert.equal(sent[0].messageId,sent[1].messageId);assert.equal(sent[0].disableFileAccess,true);assert.equal(sent[0].disableUrlAccess,true);assert.match(sent[0].html,/Agentibe AI/);assert.equal(sent[0].text,message.text);assert.ok(Buffer.isBuffer(sent[0].attachments[0].content));
 await assert.rejects(sender.send({...message,to:'bad\r\nBcc:other@example.com'},{idempotencyKey:id}));
 const controller=new AbortController();controller.abort();await assert.rejects(sender.send(message,{idempotencyKey:id,signal:controller.signal}),/mail_cancelled/);assert.equal(sent.length,2);
});
test('private key rings require canonical 32-byte keys, an available current key and restricted files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agentibe-mail-config-')),path=join(dir,'mail-keys.json'),key=randomBytes(32);
 try{
  await writeFile(path,JSON.stringify({current:'key-1',keys:{'key-1':key.toString('base64')}}),{mode:0o600});
  const ring=await readSharedKeyRing(path);assert.ok(ring.keys['key-1'].equals(key));
  await writeFile(path,JSON.stringify({current:'missing',keys:{'key-1':key.toString('base64')}}));await assert.rejects(readSharedKeyRing(path));
  await writeFile(path,JSON.stringify({current:'key-1',keys:{'key-1':'wrong-size'}}));await assert.rejects(readSharedKeyRing(path));
  if(process.platform!=='win32'){await writeFile(path,JSON.stringify({current:'key-1',keys:{'key-1':key.toString('base64')}}));await chmod(path,0o644);await assert.rejects(readSharedKeyRing(path));}
 }finally{const target=await realpath(dir),parent=await realpath(tmpdir());if(dirname(target)!==parent||!basename(target).startsWith('agentibe-mail-config-'))throw Error('Unsafe temporary cleanup path.');await rm(target,{recursive:true,force:true});}
});
