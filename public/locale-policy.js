export function languageTag(value){try{if(typeof value!=='string'||value.length>60)return null;return Intl.getCanonicalLocales(value)[0]||null;}catch{return null;}}
export function chooseLanguage(saved,languages){return languageTag(saved?.mode==='manual'?saved.tag:null)||languageTag(languages?.[0])||'en';}
export function textDirection(tag){return /^(ar|fa|he|ur|ps|sd|dv|yi)(-|$)/i.test(tag)?'rtl':'ltr';}
export function suggestedCountry(tag){try{return new Intl.Locale(tag).region||'';}catch{return '';}}
