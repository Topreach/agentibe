import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
export class SharedEnvelope{
 constructor(ring){this.kid=ring?.current;this.keys=new Map(Object.entries(ring?.keys||{}));if(!this.keys.has(this.kid)||[...this.keys].some(([id,key])=>!/^[-a-zA-Z0-9_]{1,40}$/.test(id)||!Buffer.isBuffer(key)||key.length!==32))throw Error('A valid shared encryption key ring is required.');}
 seal(label,value){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',this.keys.get(this.kid),iv);c.setAAD(Buffer.from(JSON.stringify([label,this.kid])));const bytes=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return {kid:this.kid,iv:iv.toString('hex'),tag:c.getAuthTag().toString('hex'),cipher:bytes.toString('hex')};}
 open(label,value){try{const d=createDecipheriv('aes-256-gcm',this.keys.get(value.kid),Buffer.from(value.iv,'hex'));d.setAAD(Buffer.from(JSON.stringify([label,value.kid])));d.setAuthTag(Buffer.from(value.tag,'hex'));return JSON.parse(Buffer.concat([d.update(Buffer.from(value.cipher,'hex')),d.final()]).toString('utf8'));}catch{throw Object.assign(Error('Encrypted shared record is unavailable.'),{status:503});}}
}
