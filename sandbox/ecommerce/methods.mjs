export const methods=['chatbot-api','woocommerce','shopify','bigcommerce','adobe','custom-api','universal-api','node-connector','woocommerce-feed','shopify-feed','universal-feed'];
export const sandboxSecret='fictional-local-only-credential-not-for-production';
export const richMethods=new Set(['chatbot-api','custom-api','universal-api','node-connector','universal-feed']);
export function methodConfig(method){
 if(!methods.includes(method))throw Error('Unsupported sandbox method');
 const type=method.endsWith('-feed')?'webhook-catalog':method==='custom-api'?'agentify-search':['universal-api','node-connector','chatbot-api'].includes(method)?'agentibe-v2':method;
 return {type,...(method==='shopify'?{apiVersion:'2026-10'}:{}),...(method==='custom-api'?{searchPath:'/search'}:{}),...(method.endsWith('-feed')?{feedAdapter:method.replace('-feed',''),feedCurrency:'BHD'}:{}),...(method==='woocommerce'?{}:{tokenEnv:'SANDBOX_CREDENTIAL'})};
}
export function universalOffers(products,connectionId){return products.map(p=>{
 const claim=value=>({value,status:'supplier_claim',unit:null,source_url:p.permalink});
 return {contract_version:'2.0-draft',supplier_id:'sandbox-seller',connection_id:connectionId,offer_id:String(p.id),offering_type:'product',title:p.name,description:p.description.replace(/<[^>]+>/g,''),
  specifications:{sku:claim(p.sku),brand:claim('Sandbox Devices'),model:claim(p.slug),condition:claim('new — fictional supplier claim'),quality:claim('Supplier-declared grade A; not independently verified'),warranty:claim('12-month limited warranty; exclusions require confirmation'),ram:claim('8 GB'),storage:claim('128 GB'),minimum_order_quantity:claim(1),delivery:claim('Manama delivery in 3–5 working days; cost not confirmed'),returns:claim('14-day return request; terms require confirmation')},
  pricing:{model:'fixed',amount:(Number(p.price)/100).toFixed(2),currency:'BHD',unit:'per_unit',tax_included:null,additional_costs:'unknown'},
  source:{url:p.permalink,source_type:'feed_snapshot',retrieved_at:new Date().toISOString(),observed_at:new Date().toISOString()},
  media:[...p.images.map(m=>({type:'image',url:m.src,caption:m.alt,display_permission:'supplier_authorised'})),{type:'video',url:new URL('/media/demo.webm',p.permalink).href,caption:'Fictional supplier demonstration',display_permission:'supplier_authorised'}],actions:[],
  product:{product_id:String(p.id),variant_id:null},availability:{kind:'product',status:'in_stock',reservation:'not_reserved'},unsupported_filters:['delivery_quote'],missing_fields:['shipping','tax','duties','verified_quality','certification','available_quantity']};
 });}
export function graphProducts(method,products){
 if(method==='shopify')return {data:{search:{pageInfo:{hasNextPage:false},nodes:products.map(p=>({id:'gid://shopify/Product/'+p.id,title:p.name,description:p.description.replace(/<[^>]+>/g,''),onlineStoreUrl:p.permalink,images:{nodes:p.images.map(m=>({url:m.src,altText:m.alt}))},variants:{pageInfo:{hasNextPage:false},nodes:[{id:'gid://shopify/ProductVariant/'+p.id,title:'Default Title',sku:p.sku,availableForSale:true,price:{amount:(Number(p.price)/100).toFixed(2),currencyCode:'BHD'}}]}}))}}};
 if(method==='bigcommerce'){
  const edges=products.map(p=>({node:{
   entityId:p.id,name:p.name,path:new URL(p.permalink).pathname,description:p.description,sku:p.sku,isPriceHidden:false,
   prices:{price:{value:Number(p.price)/100,currencyCode:'BHD'}},
   images:{edges:p.images.map(m=>({node:{url:m.src,altText:m.alt}}))},
   variants:{edges:[{node:{entityId:p.id,sku:p.sku,isPurchasable:true,prices:{price:{value:Number(p.price)/100,currencyCode:'BHD'}}}}]}
  }}));
  return {data:{site:{search:{searchProducts:{products:{pageInfo:{hasNextPage:false},edges}}}}}};
 }
 return {data:{products:{page_info:{total_pages:1},items:products.map(p=>({uid:String(p.id),sku:p.sku,name:p.name,url_key:'products/'+p.slug,url_suffix:'',__typename:'SimpleProduct',description:{html:p.description},stock_status:'IN_STOCK',price_range:{minimum_price:{final_price:{value:Number(p.price)/100,currency:'BHD'}}},media_gallery:p.images.map(m=>({__typename:'ProductImage',url:m.src,label:m.alt,disabled:false}))}))}}};
}
