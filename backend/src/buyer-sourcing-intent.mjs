// Conservative clarification aids, not a universal natural-language parser.
const digits=text=>text.replace(/[٠-٩۰-۹]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.includes(c)?'٠١٢٣٤٥٦٧٨٩'.indexOf(c):'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
const supplierWords='sellers?|suppliers?|retailers?|shops?|providers?|dealers?|vendors?|companies|businesses|بائعين|بائع|موردين|مورد|متاجر|proveedores|vendedores|fournisseurs|vendeurs|prestataires|boutiques';
const countPattern=()=>new RegExp('(\\d[\\d,]{0,11})\\s+(?:(?!(?:from|for|and|with|at|under|over|within|of|to|each|per|including)\\b)[\\p{L}-]+\\s+){0,3}(?:'+supplierWords+')(?![\\p{L}\\p{N}])','giu');
const currency='(?:BHD|BD|USD|EUR|GBP|AED|SAR|KWD|OMR|QAR|JPY|INR|CAD|AUD|SGD|NZD|ZAR|NGN|GHS|THB|CHF|KES|BDT|PKR|CNY|BRL|MXN|[$€£¥])';
const enumEvidence={
 transaction:{buy:/\b(?:buy|buying|purchase|purchasing|engage|hire|subscribe|acheter|achat|comprar|compra|contratar)\b|شراء|اشتري|أشتري|购买|購入/iu,rent:/\b(?:rent|rental|renting|louer|location|alquilar|alquiler)\b|إيجار|ايجار|استئجار|賃貸|租/iu,lease:/\b(?:lease|leasing|arrendar|bail)\b|تأجير/iu},
 mode:{'Single product':/\b(?:single|one item|one product|single purchase|un seul|un solo)\b|منتج واحد|قطعة واحدة/iu,Retail:/\b(?:retail|standard purchase|standard service|détail|minorista)\b|تجزئة/iu,Wholesale:/\b(?:wholesale|bulk|business order|en gros|mayorista)\b|جملة/iu},
 scope:{local:/\b(?:local|near me|nearby|my area|locaux|cerca de mí)\b|محلي|قريب مني/iu,foreign:/\b(?:foreign|abroad|overseas|étranger|extranjero)\b|أجنبية|اجنبية|الخارج/iu,global:/\b(?:global|worldwide|anywhere|internationally)\b|local[\s\S]*foreign|حول العالم|عالميا|العالم|mondial|mundial/iu},
 budgetBasis:{per_unit:/\b(?:per (?!month\b|year\b|project\b|hour\b)[\p{L}-]+|each|unit price)\b|لكل (?:وحدة|هاتف|قطعة)/iu,one_time:/\b(?:one[ -]time|total|whole|once|entire purchase)\b|إجمالي|اجمالي/iu,per_project:/\bper[ -]project\b|لكل مشروع/iu,hourly:/\b(?:per[ -]hour|hourly)\b|بالساعة/iu,monthly_subscription:/\b(?:per[ -]month|monthly)\b|شهري/iu,annual_subscription:/\b(?:per[ -]year|annually|annual)\b|سنوي/iu,monthly_rent:/\b(?:per[ -]month|monthly)\b|شهري/iu,annual_rent:/\b(?:per[ -]year|annually|annual)\b|سنوي/iu}
};
export function groundBuyerEnumEvidence(value,text){
 if(!Array.isArray(value.evidence))return value;
 const copy={...value,evidence:value.evidence.map(entry=>{
  if(typeof entry?.quote!=='string'||text.includes(entry.quote))return entry;
  const pattern=entry.quote.trim().split(/\s+/).map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
  if(!pattern)return entry;const actual=text.match(new RegExp(pattern,'iu'))?.[0];return actual?{...entry,quote:actual}:entry;
 })};
 for(const [field,values] of Object.entries(enumEvidence)){
  const rule=values[copy[field]];if(!rule)continue;
  const grounded=copy.evidence.some(entry=>{
   if(entry.field!==field||typeof entry.quote!=='string'||!text.includes(entry.quote)||!rule.test(entry.quote))return false;
   const at=text.lastIndexOf(entry.quote),context=text.slice(Math.max(0,at-30),at+entry.quote.length);
   if(field==='transaction'&&/\b(?:do not|don't|never|not authori[sz]ed)\b/iu.test(context))return false;
   if(field==='budgetBasis'&&/\bnot\s+(?:priced\s+)?(?:per|each)\b/iu.test(context))return false;
   return true;
  });
  if(!grounded){copy[field]=null;copy.evidence=copy.evidence.filter(entry=>entry.field!==field);}
 }
 if(copy.budgetBasis===null&&copy.budget!==null){
  const quotes=copy.evidence.filter(entry=>entry.field==='budget'&&typeof entry.quote==='string'&&text.includes(entry.quote));
  const quote=quotes.at(-1)?.quote;
  if(quote&&!/\bnot\s+(?:priced\s+)?(?:per|each)\b/i.test(quote)){
   const rental=['property','land','vehicle'].includes(copy.category)&&['rent','lease'].includes(copy.transaction);
   const choices=Object.entries(enumEvidence.budgetBasis).filter(([basis,rule])=>rule.test(quote)&&(!basis.endsWith('_rent')||rental)&&(!basis.endsWith('_subscription')||!rental)&&!(copy.category==='services'&&basis==='per_unit'));
   if(choices.length===1){copy.budgetBasis=choices[0][0];copy.evidence=copy.evidence.filter(entry=>entry.field!=='budgetBasis');copy.evidence.push({field:'budgetBasis',quote});}
  }
 }
 return copy;
}
export function analyseBuyerSourcingIntent(text){
 const normalized=digits(String(text||'')),counts=[...normalized.matchAll(countPattern())].map(match=>({count:Number(match[1].replaceAll(',','')),quote:String(text).slice(match.index,match.index+match[0].length),index:match.index,length:match[0].length})).filter(item=>Number.isSafeInteger(item.count)&&item.count>0&&item.count<=1000000);
 const money='(?:\\d[\\d,.]*\\s*'+currency+'|'+currency+'\\s*\\d[\\d,.]*)';
 const priceContext=normalized.split(/[\n!?;]|\.(?=\s+\p{L})/u).filter(part=>new RegExp(money,'i').test(part)).at(-1)||normalized;
 const vague=new RegExp('\\b(?:price range|range of price|around|about|approximately|roughly)\\s*(?:of\\s+|is\\s+|:\\s*)?'+money,'i').test(priceContext),ceiling=/\b(?:under|at most|up to|maximum|no more than|less than)\b/i.test(priceContext.replace(/\bnot (?:a )?(?:strict )?maximum\b/gi,''));
 return {requestedSupplierCount:counts.at(-1)?.count??null,counts,priceNeedsClarification:vague&&!ceiling,selectionNeedsCriteria:/\b(?:best|most reliable|highest quality)\b|الأفضل|افضل|meilleur|mejor/iu.test(normalized)};
}
export function clarifyBuyerSourcingBrief(brief,text){
 const intent=analyseBuyerSourcingIntent(text);let quantity=brief.quantity,budget=brief.budget;const clarifications=[];
 if(quantity!==null&&intent.counts.some(item=>item.count===quantity)){
  let remaining=digits(text);for(const item of [...intent.counts].reverse())remaining=remaining.slice(0,item.index)+' '.repeat(item.length)+remaining.slice(item.index+item.length);
  remaining=remaining.replace(new RegExp('(?:'+currency+'\\s*\\d[\\d,.]*|\\d[\\d,.]*\\s*'+currency+')(?![\\p{L}])','giu'),' ');
  if(![...remaining.matchAll(/\d[\d,]*(?:\.\d+)?/g)].some(match=>Number(match[0].replaceAll(',',''))===quantity)){
   quantity=null;clarifications.push('How many items or service units do you need? The requested seller count is not an order quantity.');
  }
 }
 if(intent.priceNeedsClarification){budget=null;clarifications.push('Is the price a strict maximum or an approximate target, and is it per item or for the whole request?');}
 if(intent.selectionNeedsCriteria&&!brief.quality)clarifications.push('What matters most when choosing: confirmed total cost, condition, delivery, warranty or supplier capability?');
 return {...brief,quantity,budget,questions:[...new Set([...clarifications,...brief.questions])].slice(0,3),sourcingIntent:{requestedSupplierCount:intent.requestedSupplierCount,priceNeedsClarification:intent.priceNeedsClarification,selectionNeedsCriteria:intent.selectionNeedsCriteria}};
}
