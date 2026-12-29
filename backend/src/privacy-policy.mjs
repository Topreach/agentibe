const fail=message=>Object.assign(Error(message),{status:400});
export function validatePrivacy(input){
 const value={};for(const [key,max]of Object.entries({operatorName:200,operatorAddress:1000,jurisdiction:200,contactEmail:254,retentionReason:2000})){if(typeof input[key]!=='string'||input[key].length>max)throw fail('Enter valid '+key+'.');value[key]=input[key].trim();}
 if(!Number.isInteger(input.retentionDays)||input.retentionDays<1||input.retentionDays>36500)throw fail('Set a retention period between 1 and 36500 days based on your approved policy.');
 if(value.retentionReason.length<10)throw fail('Explain why transaction, dispute and audit records are retained.');
 if(!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(value.contactEmail))throw fail('Enter a valid privacy contact email.');
 if(typeof input.published!=='boolean')throw fail('Choose whether to publish this policy.');
 if(input.published&&(!value.operatorName||!value.operatorAddress||!value.jurisdiction))throw fail('Complete the operator name, address and jurisdiction before publishing.');
 return {...value,retentionDays:input.retentionDays,published:input.published};
}
export function publicPrivacy(value={},revision=0){
 const configured=value.published===true&&Number.isInteger(value.retentionDays)&&value.retentionDays>=1&&value.retentionDays<=36500&&typeof value.retentionReason==='string'&&value.retentionReason.length>=10&&!!value.operatorName&&!!value.operatorAddress&&!!value.jurisdiction&&!!value.contactEmail;
 return {configured,revision:Number(revision),...(configured?Object.fromEntries(['operatorName','operatorAddress','jurisdiction','contactEmail','retentionDays','retentionReason'].map(key=>[key,value[key]])):{}),published:value.published===true};
}
