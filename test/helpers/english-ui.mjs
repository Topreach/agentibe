// These unit fixtures isolate business/presentation behavior from the DOM locale
// controller. Real English/Arabic rendering is covered by Playwright journeys.
export const englishUi=Object.freeze({
 text:value=>value,
 mark:value=>String(value??''),
 setText:(node,value)=>(node.textContent=value),
 setAttribute:(node,name,value)=>node.setAttribute(name,value),
 setMessage:(node,template,params={})=>(node.textContent=template.replace(/\{(\w+)\}/g,(all,key)=>Object.hasOwn(params,key)?String(params[key]):all))
});
