const validMoney=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER;
const source=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}};
export const destinationKey=request=>JSON.stringify(request.destination||{country:request.buyerCountry,area:request.searchArea||null});
export function costComparison(listing,request={}){
 const p=listing.price,q=request.quantity||1;
 let digits;try{digits=new Intl.NumberFormat('en',{style:'currency',currency:p.currency}).resolvedOptions().maximumFractionDigits;}catch{digits=2;}const scale=10**digits;
 const minor=value=>{if(!validMoney(value))return null;const n=value*scale,r=Math.round(n);return Number.isSafeInteger(r)&&Math.abs(n-r)<0.000001?BigInt(r):null;};
 const display=value=>value!==null&&value<=BigInt(Number.MAX_SAFE_INTEGER)?Number(value)/scale:null;
 const base=minor(p.amount),subtotalMinor=base!==null&&Number.isSafeInteger(q)&&q>0&&['per_unit','total_sale','per_project'].includes(p.basis)&&(p.basis==='per_unit'||q===1)&&p.model!=='starting_at'&&!p.isVariantRange?base*BigInt(p.basis==='per_unit'?q:1):null;
 const subtotal=display(subtotalMinor);
 const quote=p.costQuote,matched=!!quote&&quote.quantity===q&&quote.destinationKey===destinationKey(request)&&quote.currency===p.currency;
 const component=name=>{const c=matched?quote[name]:null;return c&&['confirmed','estimated'].includes(c.status)&&validMoney(c.amount)&&source(c.sourceUrl)?{amount:c.amount,status:c.status,sourceUrl:source(c.sourceUrl)}:{amount:null,status:'unconfirmed',sourceUrl:null};};
 const shipping=component('shipping'),tax=component('tax'),duties=component('duties'),fees=component('fees');
 const complete=subtotal!==null&&[shipping,tax,duties,fees].every(c=>c.status==='confirmed'&&minor(c.amount)!==null);const sum=complete?display([shipping,tax,duties,fees].reduce((total,c)=>total+minor(c.amount),subtotalMinor)):null;
 return {currency:p.currency,quantity:q,basePrice:p.amount,baseBasis:p.basis,subtotal,shipping,tax,duties,fees,totalConfirmedPrice:sum!==null&&validMoney(sum)?sum:null,complete:complete&&validMoney(sum),scope:listing.category==='services'?{mode:listing.service?.mode||'unknown',durationMinutes:listing.service?.durationMinutes??null,deliverables:listing.service?.deliverables||null}:null,notice:complete?'Confirmed supplier charges for this quantity and destination; checkout may change.':'Unconfirmed charges — check supplier checkout. Estimates are excluded from a confirmed total.'};
}
