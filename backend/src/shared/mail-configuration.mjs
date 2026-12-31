import {brandedEmail} from '../email-branding.mjs';
import {lstat,readFile} from 'node:fs/promises';
import nodemailer from 'nodemailer';
const invalid=()=>Error('Configure the private account-mail key ring, canonical HTTPS origin and verified SMTP settings.');
export async function readSharedKeyRing(path){
 if(typeof path!=='string'||!path)throw invalid();
 const stat=await lstat(path);if(!stat.isFile()||stat.isSymbolicLink()||stat.size>16384||process.platform!=='win32'&&(stat.mode&0o077)!==0)throw invalid();
 const input=JSON.parse(await readFile(path,'utf8'));
 if(!input||!/^[-a-zA-Z0-9_]{1,40}$/.test(input.current||'')||!input.keys||Array.isArray(input.keys)||typeof input.keys!=='object'||Object.keys(input.keys).length>8)throw invalid();
 const keys=Object.create(null);for(const [kid,value] of Object.entries(input.keys)){
  if(!/^[-a-zA-Z0-9_]{1,40}$/.test(kid)||typeof value!=='string')throw invalid();
  const bytes=Buffer.from(value,'base64');if(bytes.length!==32||bytes.toString('base64')!==value)throw invalid();keys[kid]=bytes;
 }
 if(!keys[input.current])throw invalid();return {current:input.current,keys};
}
export function createSharedSmtpSender({env=process.env,transportFactory=nodemailer.createTransport}={}){
 if(env.AGENTIBE_ACCOUNT_MAIL_ENABLED!=='1')return null;
 const host=env.AGENTIBE_SMTP_HOST,port=Number(env.AGENTIBE_SMTP_PORT||587),from=env.AGENTIBE_SMTP_FROM,user=env.AGENTIBE_SMTP_USER,password=env.AGENTIBE_SMTP_PASSWORD;
 let origin;try{origin=new URL(env.AGENTIBE_PUBLIC_ORIGIN);}catch{throw invalid();}
 if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||typeof host!=='string'||!/^[-a-zA-Z0-9.]{1,253}$/.test(host)||!Number.isInteger(port)||port<1||port>65535||typeof from!=='string'||from.length>254||!from.includes('@')||/[\r\n]/.test(from)||Boolean(user)!==Boolean(password))throw invalid();
 const transport=transportFactory({host,port,secure:port===465,requireTLS:true,tls:{rejectUnauthorized:true},...(user?{auth:{user,pass:password}}:{}),pool:true,maxConnections:2,maxMessages:100,connectionTimeout:5000,greetingTimeout:5000,socketTimeout:10000,logger:false,debug:false});
 return {
  async send(message,{idempotencyKey,signal}={}){
   if(signal?.aborted)throw Error('mail_cancelled');
   if(!/^[-a-f0-9]{36}$/.test(idempotencyKey||'')||typeof message.to!=='string'||message.to.length>254||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.to)||typeof message.subject!=='string'||!message.subject||message.subject.length>160||/[\r\n]/.test(message.subject)||typeof message.text!=='string'||Buffer.byteLength(message.text)>16384)throw Error('Invalid account email envelope.');
   // SMTP Message-ID is deterministic but is not a provider deduplication promise.
   await transport.sendMail({from,to:message.to,subject:message.subject,text:message.text,...await brandedEmail({subject:message.subject,text:message.text,language:message.language,origin:origin.origin}),messageId:'<'+idempotencyKey+'@'+origin.hostname+'>',disableFileAccess:true,disableUrlAccess:true});
   if(signal?.aborted)throw Error('mail_cancelled');return {submitted:true};
  },
  close(){transport.close();},
 };
}
