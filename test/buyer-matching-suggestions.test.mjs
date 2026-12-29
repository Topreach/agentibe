import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const context=vm.createContext({});vm.runInContext(readFileSync(new URL('../public/buyer-requirements.js',import.meta.url),'utf8'),context);
const suggest=input=>JSON.parse(JSON.stringify(context.buyerMatchingSuggestions(input)));
test('matching suggestions retain explicit standard names and calendar-day requirements for buyer review',()=>{assert.deepEqual(suggest({quality:'ISO 9001:2015 certified and BIFMA X5.1',delivery:'Delivery within 14 calendar days'}),{certifications:['ISO 9001:2015','BIFMA X5.1'],maxLeadTimeDays:14});});
test('matching suggestions do not invent standards, translate business days or guess deadlines',()=>{for(const delivery of ['within 14 business days','within 10 working days','before Friday','within two weeks','next day'])assert.equal(suggest({quality:'Excellent quality like this picture',delivery}).maxLeadTimeDays,null);assert.deepEqual(suggest({quality:'Excellent quality like this picture'}).certifications,[]);assert.equal(suggest({delivery:'within 9999 days'}).maxLeadTimeDays,null);});
