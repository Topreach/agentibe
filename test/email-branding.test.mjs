import test from 'node:test';
import assert from 'node:assert/strict';
import {brandedEmail} from '../backend/src/email-branding.mjs';
import nodemailer from 'nodemailer';
import {SharedConfiguration} from '../backend/src/shared/configuration.mjs';
import {randomUUID} from 'node:crypto';

test('branded mail embeds first-party artwork and safely links same-origin account actions',async()=>{
 const result=await brandedEmail({subject:'Verify your email',text:'Welcome.\n\nConfirm access:\nhttps://agentibe.example/supplier/verify-email#token=synthetic',origin:'https://agentibe.example'});
 assert.match(result.html,/alt="Agentibe AI"/);assert.match(result.html,/src="cid:agentibe-logo@agentibe.com"/);
 assert.match(result.html,/href="https:\/\/agentibe.example\/supplier\/verify-email#token=synthetic"/);
 assert.equal(result.attachments.length,1);const attachment=result.attachments[0];assert.equal(attachment.cid,'agentibe-logo@agentibe.com');assert.equal(attachment.contentDisposition,'inline');assert.ok(Buffer.isBuffer(attachment.content));assert.equal(attachment.content.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(attachment.path,undefined);assert.equal(attachment.href,undefined);
});

test('email content escapes HTML and does not turn external text into trusted action links',async()=>{
 const result=await brandedEmail({subject:'<img src=x onerror=alert(1)>',text:'<script>alert(1)</script>\nhttps://evil.example/reset?x=1&y=2\nhttps://agentibe.example/verify?x=1&y=2',origin:'https://agentibe.example'});
 assert.doesNotMatch(result.html,/<script>|<img src=x|href="https:\/\/evil.example/);assert.match(result.html,/&lt;script&gt;/);assert.match(result.html,/x=1&amp;y=2/);
 await assert.rejects(brandedEmail({subject:'Fixture',text:'Fixture',origin:'https://user:password@agentibe.example'}));
});

test('email MIME contains both plain text and HTML with a real inline image',async()=>{
 const text='Confirm your company email.',brand=await brandedEmail({subject:'Verify email',text});
 const transport=nodemailer.createTransport({streamTransport:true,buffer:true,newline:'unix'});
 const result=await transport.sendMail({from:'support@agentibe.com',to:'recipient@example.com',subject:'Verify email',text,...brand,disableFileAccess:true,disableUrlAccess:true});
 const mime=result.message.toString();assert.match(mime,/Content-Type: text\/plain/);assert.match(mime,/Content-Type: text\/html/);assert.match(mime,/Content-Type: image\/png/);assert.match(mime,/Content-ID: <agentibe-logo@agentibe.com>/);assert.match(mime,/Content-Disposition: inline/);assert.match(mime,/Confirm your company email/);
});

test('shared managed SMTP sender preserves gates and includes the same branded MIME fields',async()=>{
 const sent=[],config=new SharedConfiguration({store:{},auth:{},publicOrigin:'https://agentibe.example'});
 config.mailReady=async()=>({smtp:{row:{revision:1},data:{fromName:'Agentibe',fromEmail:'support@example.com'}},mail:{row:{revision:2}}});
 config.transport=async()=>({sendMail:async value=>{sent.push(value);return {accepted:[value.to]};},close(){}});
 const message={to:'recipient@example.com',subject:'Fixture verification',text:'https://agentibe.example/verify#synthetic'};
 await config.sender().send(message,{idempotencyKey:randomUUID()});assert.equal(sent.length,1);assert.equal(sent[0].text,message.text);assert.match(sent[0].html,/Agentibe AI/);assert.equal(sent[0].attachments[0].cid,'agentibe-logo@agentibe.com');assert.equal(sent[0].disableFileAccess,true);
 await assert.rejects(config.sender().send({...message,subject:'Bad\r\nBcc: anyone@example.com'},{idempotencyKey:randomUUID()}));assert.equal(sent.length,1);
});
