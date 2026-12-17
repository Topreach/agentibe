import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isStorageFailure} from './storage-errors.mjs';
const briefFields=new Set(['category','transaction','mode','scope','budgetBasis','buyerCountry','supplierCountry','searchArea','technologies','quality','delivery','currency','quantity','budget']);
export const aiOutcomeSurfaces=new Set(['brief','conversation','answer','followup']);
export const aiOutcomeCategories=new Set(['accepted','rate_limited','ai_unavailable','ai_incomplete','refused','storage_unavailable','rejected:summary','rejected:evidence','rejected:questions','rejected:observations','rejected:code','rejected:amount',...['invalid','inferred'].flatMap(kind=>[...briefFields].map(field=>'rejected:'+kind+':'+field))]);
// Maps a buyer-AI failure to a bounded outcome category. Null means the failure is
// outside the AI contract — input, origin, access or selection checks — and is not
// counted. Only schema field names and rule labels are stored, never buyer text.
export function classifyAiOutcome(error){
 if(isStorageFailure(error))return 'storage_unavailable';
 const message=typeof error==='string'?error:error?.message;
 if(typeof message!=='string')return null;
 const inferred=/^AI inferred an unstated ([a-zA-Z]+)/.exec(message);if(inferred&&briefFields.has(inferred[1]))return 'rejected:inferred:'+inferred[1];
 const invalid=/^Invalid AI ([a-zA-Z]+)/.exec(message);if(invalid&&briefFields.has(invalid[1]))return 'rejected:invalid:'+invalid[1];
 if(message.startsWith('AI brief could not be validated'))return 'rejected:summary';
 if(message.startsWith('AI evidence does not match')||message.startsWith('Supplier answer evidence could not be validated'))return 'rejected:evidence';
 if(message.startsWith('Invalid clarification questions'))return 'rejected:questions';
 if(message.startsWith('Image observations could not be validated'))return 'rejected:observations';
 if(message.startsWith('Invalid country code')||message.startsWith('Invalid currency'))return 'rejected:code';
 if(message.startsWith('Quantity needs buyer clarification')||message.startsWith('Invalid budget'))return 'rejected:amount';
 if(message.includes('busy')||message.includes('limit has been reached')||message.includes('limit reached'))return 'rate_limited';
 if(message.includes('not configured')||message.includes('unavailable'))return 'ai_unavailable';
 if(message.includes('could not assist')||message.includes('could not organise'))return 'refused';
 if(message.includes('incomplete')||message.includes('could not be read')||message.includes('could not be validated')||message.includes('could not be retrieved'))return 'ai_incomplete';
 return null;
}
export class AiTelemetry{
 constructor({file,clock=()=>Date.now()}={}){this.clock=clock;const name=file instanceof URL?fileURLToPath(file):file||':memory:';if(name!==':memory:')mkdirSync(dirname(name),{recursive:true});this.db=new DatabaseSync(name);this.db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS ai_outcomes(day TEXT NOT NULL,surface TEXT NOT NULL,category TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,surface,category))');}
 record(surface,category){if(!aiOutcomeSurfaces.has(surface)||!aiOutcomeCategories.has(category))throw Error('Unknown AI outcome.');this.db.prepare('INSERT INTO ai_outcomes(day,surface,category,count) VALUES(?,?,?,1) ON CONFLICT(day,surface,category) DO UPDATE SET count=count+1').run(new Date(this.clock()).toISOString().slice(0,10),surface,category);}
 summary(){const days=this.db.prepare('SELECT day,surface,category,count FROM ai_outcomes ORDER BY day DESC,surface,category').all(),totals={};for(const row of days){const key=row.surface+':'+row.category;totals[key]=(totals[key]||0)+row.count;}return {days,totals};}
 close(){this.db.close();}
}
