import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {readFileSync} from 'node:fs';
import {normaliseUniversalOffer} from '../../backend/src/connections/extended-drivers.mjs';
const root=new URL('../../contracts/universal-v2/',import.meta.url);
export const loadFixture=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'));
export const schema=loadFixture('baseline.schema.json');
const ajv=new Ajv2020({allErrors:true,strict:true,strictRequired:false,allowUnionTypes:true});
addFormats(ajv);ajv.addSchema(schema);
const validators=new Map();
// Compile every definition before any negative test can accidentally catch a schema-authoring error.
for(const name of Object.keys(schema.$defs))validators.set(name,ajv.getSchema(schema.$id+'#/$defs/'+name));
export function validateWire(definition,value){
 const validate=validators.get(definition)||ajv.getSchema(schema.$id+'#/$defs/'+definition);
 if(!validate)throw Error('Unknown contract definition');validators.set(definition,validate);
 if(!validate(value))throw Error('Contract validation failed: '+validate.errors.map(e=>e.instancePath+' '+e.keyword).join('; '));
 return value;
}
export const fixtureConfig={id:'example-connection',name:'Synthetic supplier',baseUrl:'https://supplier.example.com',categories:['goods','services'],supplierCountry:'BH',mediaDisplayApproved:false};
export function checkOffer(value,config=fixtureConfig){validateWire('Offer',value);return normaliseUniversalOffer(value,config,'2026-11-21T00:00:00Z');}
