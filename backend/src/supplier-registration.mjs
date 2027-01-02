import {confirmedAccountReferral} from './account-referrals.mjs';
import {createHash} from 'node:crypto';
import {companyEmail} from './company-email.mjs';
import {isIP} from 'node:net';
export const registrationTerms={version:'2026-11-15',title:'Supplier registration terms',sections:[
 'Provide accurate company information and register only if you are authorised to represent the company and connect its websites.',
 'Use your company email and protect your password and API credentials. Registration does not verify company ownership or activate a live connection.',
 'Authorise only information you have the right to share. Catalogue access, connection testing and approval are separate steps.',
 'You remain responsible for your offers, prices, availability, selling conditions, buyer payments on your website and fulfilment.',
 'Applicable supplier-paid commission rates and billing terms must be separately displayed and accepted before a connection is activated. These registration terms do not set a commission rate.',
 'Agentibe may restrict or suspend accounts for misuse, inaccurate information or failure to meet agreed obligations. Contact support for account or registration problems.'
]};
export const termsDigest=createHash('sha256').update(JSON.stringify(registrationTerms)).digest('hex');
/** A convenience translation of the same accepted version; canonical text and digest stay unchanged. */
export function localizedRegistrationTerms(language){
 if(language!=='ar')return registrationTerms;
 return {version:registrationTerms.version,language:'ar',title:'شروط تسجيل المورد',translationNotice:'ترجمة عربية للشروط المسجلة بالإصدار نفسه. يتوفر النص الإنجليزي الأصلي للمراجعة.',original:registrationTerms,sections:[
  'قدم معلومات دقيقة عن الشركة، وسجّل فقط إذا كنت مخولًا بتمثيلها وربط مواقعها.',
  'استخدم بريد شركتك واحمِ كلمة المرور وبيانات اعتماد API. لا يثبت التسجيل ملكية الشركة ولا يفعّل اتصالًا مباشرًا.',
  'صرّح فقط بالمعلومات التي يحق لك مشاركتها. الوصول إلى الكتالوج واختبار الاتصال واعتماده خطوات منفصلة.',
  'تظل مسؤولًا عن عروضك وأسعارك وتوفرها وشروط البيع ومدفوعات المشترين في موقعك وتنفيذ الطلبات.',
  'يجب عرض نسب العمولة التي يدفعها المورد وشروط الفوترة وقبولها بصورة منفصلة قبل تفعيل الاتصال. لا تحدد شروط التسجيل هذه نسبة عمولة.',
  'قد يقيد Agentibe الحسابات أو يوقفها بسبب سوء الاستخدام أو المعلومات غير الدقيقة أو عدم الوفاء بالالتزامات المتفق عليها. تواصل مع الدعم بخصوص مشكلات الحساب أو التسجيل.'
 ]};
}
export function validateSupplierRegistration(input){
 const allowed=['email','password','confirmPassword','companyName','companyWebsite','representativeName','position','businessType','offerings','country','termsAccepted','termsVersion','referralCode','referralConfirmed'];
 if(!input||Array.isArray(input)||Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Invalid supplier registration fields.');
 const text=(key,max=200)=>{const value=input[key];if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw Error('Complete '+key.replace(/[A-Z]/g,m=>' '+m.toLowerCase())+'.');return value.trim();};
 const accountReferral=confirmedAccountReferral(input);
 const companyName=text('companyName'),representativeName=text('representativeName'),position=text('position'),offerings=text('offerings',1000);
 let website;try{website=new URL(text('companyWebsite',2000));if(website.protocol!=='https:'||website.username||website.password||website.search||website.hash||isIP(website.hostname)||!website.hostname.includes('.')||website.hostname.endsWith('.localhost'))throw Error();}catch{throw Error('Enter your public company website using https:// without credentials or query parameters.');}
 if(!['ecommerce','services','both','other'].includes(input.businessType))throw Error('Choose your company business type.');
 if(typeof input.country!=='string'||!/^[A-Z]{2}$/.test(input.country))throw Error('Choose your company country.');
 try{new Intl.DisplayNames(['en'],{type:'region',fallback:'none'}).of(input.country)||(()=>{throw Error();})();}catch{throw Error('Choose a valid company country.');}
 if(input.termsAccepted!==true||input.termsVersion!==registrationTerms.version)throw Error('Read and accept the current supplier registration terms before creating your account.');
 if(typeof input.password!=='string'||input.password.length<15||input.password.length>128)throw Error('Use a password of 15–128 characters.');
 if(input.password!==input.confirmPassword)throw Error('The passwords do not match.');
 const email=companyEmail(input.email,[website.href]);
 return {...(accountReferral?{accountReferral}:{}),email,companyName,companyWebsite:website.href,representativeName,position,businessType:input.businessType,offerings,country:input.country,termsVersion:registrationTerms.version,termsDigest};
}
