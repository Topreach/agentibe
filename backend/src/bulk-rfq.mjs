const fail=message=>Object.assign(Error(message),{status:400});
const text=(value,label,max)=>{if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw fail('Provide '+label+' within '+max+' characters.');return value.trim();};
export function normalizeRfq(value,request=null){
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['quantity','specifications','deliveryLocation','requiredBy'].includes(k)))throw fail('Use supported quotation-request fields.');
 if(!Number.isInteger(value.quantity)||value.quantity<1||value.quantity>1000000)throw fail('Quotation quantity must be a whole number from 1 to 1,000,000.');
 if(request&&value.quantity!==request.quantity)throw fail('Quotation quantity must match your reviewed search. Update the request and search again.');
 const requiredBy=value.requiredBy||null;
 if(requiredBy&&(!/^\d{4}-\d{2}-\d{2}$/.test(requiredBy)||!Number.isFinite(Date.parse(requiredBy))||new Date(requiredBy).toISOString().slice(0,10)!==requiredBy))throw fail('Use a valid required-by date.');
 return {quantity:value.quantity,specifications:text(value.specifications,'the specifications',2000),deliveryLocation:text(value.deliveryLocation,'the delivery or service location',300),requiredBy};
}
export const enquiryReference=id=>'AGB-'+String(id).replaceAll('-','').toUpperCase();
export function rfqFingerprint(input){return input.action==='create'&&input.rfq!=null?[normalizeRfq(input.rfq)]:[];}
