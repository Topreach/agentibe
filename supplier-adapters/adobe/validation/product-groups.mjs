export const productGroups=Object.freeze([
 {id:'furniture',label:'Furniture',aliases:['furniture'],parent:null},
 {id:'office_furniture',label:'Office furniture',aliases:['office furniture','workplace furniture'],parent:'furniture'},
 {id:'office_chairs',label:'Office chairs',aliases:['office chairs','office chair','ergonomic chairs','ergonomic chair'],parent:'office_furniture'},
 {id:'office_desks',label:'Office desks',aliases:['office desks','office desk','standing desks','standing desk'],parent:'office_furniture'},
 {id:'home_furniture',label:'Home furniture',aliases:['home furniture','bedroom furniture','dining furniture','sofas'],parent:'furniture'},
 {id:'electronics',label:'Electronics',aliases:['electronics','electronic products','consumer electronics'],parent:null},
 {id:'computers',label:'Computers',aliases:['computers','computer hardware','personal computers','desktop computers'],parent:'electronics'},
 {id:'laptops',label:'Laptops',aliases:['laptops','laptop computers','notebook computers'],parent:'computers'},
 {id:'computer_accessories',label:'Computer accessories',aliases:['computer accessories','pc peripherals','computer peripherals'],parent:'computers'},
 {id:'computer_keyboards',label:'Computer keyboards',aliases:['computer keyboards','computer keyboard','wireless keyboards','wireless keyboard','mechanical keyboards','mechanical keyboard'],parent:'computer_accessories'},
 {id:'phones',label:'Mobile phones',aliases:['mobile phones','smartphones','smart phones'],parent:'electronics'},
 {id:'phone_accessories',label:'Phone accessories',aliases:['phone accessories','mobile accessories','phone cases'],parent:'electronics'},
 {id:'server_hardware',label:'Server hardware',aliases:['server hardware','rack servers','computer servers'],parent:'computers'},
 {id:'appliances',label:'Home appliances',aliases:['home appliances','household appliances','refrigerators','washing machines'],parent:null},
 {id:'clothing',label:'Clothing',aliases:['clothing','apparel','garments','menswear','womenswear'],parent:null},
 {id:'workwear',label:'Workwear and uniforms',aliases:['workwear','uniforms','work uniforms'],parent:'clothing'},
 {id:'footwear',label:'Footwear',aliases:['footwear','shoes','boots'],parent:null},
 {id:'beauty',label:'Beauty and personal care',aliases:['beauty products','personal care','cosmetics','skincare'],parent:null},
 {id:'food',label:'Food products',aliases:['food products','food supplies','groceries','packaged food'],parent:null},
 {id:'beverages',label:'Beverages',aliases:['beverages','drinks','bottled water'],parent:'food'},
 {id:'agricultural_supplies',label:'Agricultural supplies',aliases:['agricultural supplies','farming supplies','seeds','fertilizers'],parent:null},
 {id:'tools',label:'Tools',aliases:['hand tools','power tools','industrial tools'],parent:null},
 {id:'building_materials',label:'Building materials',aliases:['building materials','construction materials','cement','roofing materials'],parent:null},
 {id:'machinery',label:'Machinery and equipment',aliases:['industrial machinery','manufacturing equipment','machinery'],parent:null},
 {id:'packaging',label:'Packaging supplies',aliases:['packaging supplies','packaging materials','cartons','shipping boxes'],parent:null},
 {id:'office_supplies',label:'Office supplies',aliases:['office supplies','stationery','printer paper'],parent:null},
 {id:'automotive_parts',label:'Automotive parts',aliases:['automotive parts','auto parts','car parts','vehicle parts'],parent:null},
 {id:'medical_supplies',label:'Medical supplies',aliases:['medical supplies','medical equipment'],parent:null},
 {id:'sports',label:'Sports and fitness goods',aliases:['sports equipment','fitness equipment','sporting goods'],parent:null},
 {id:'books',label:'Books',aliases:['books','printed books','textbooks'],parent:null},
 {id:'toys',label:'Toys and games',aliases:['toys','board games','educational toys'],parent:null},
 {id:'musical_instruments',label:'Musical instruments',aliases:['musical instruments','musical keyboards','digital pianos','guitars'],parent:null},
 {id:'home_garden',label:'Home and garden supplies',aliases:['garden supplies','gardening tools','home decor'],parent:null},
 {id:'digital_products',label:'Digital products',aliases:['digital products','digital downloads','software licenses'],parent:null}
]);
const normalize=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
export function validateProductGroups(ids){if(!Array.isArray(ids)||ids.length>productGroups.length||ids.some(id=>!productGroups.some(g=>g.id===id))||new Set(ids).size!==ids.length)throw Error('Invalid product group selection');return ids;}
export function groupProductOfferings(claims){const found=new Map();for(const claim of claims||[]){if(claim.field!=='product_categories'||typeof claim.value!=='string'||typeof claim.quote!=='string'||typeof claim.sourceUrl!=='string')continue;const value=' '+normalize(claim.value)+' ';for(const group of productGroups){if(group.aliases.some(alias=>value.includes(' '+normalize(alias)+' '))){if(!found.has(group.id))found.set(group.id,{id:group.id,label:group.label,evidence:[]});found.get(group.id).evidence.push({offering:claim.value,quote:claim.quote,sourceUrl:claim.sourceUrl});}}}return [...found.values()];}
export function productGroupMatches(requested,offered){return requested.some(id=>offered.some(candidate=>{let current=candidate;const seen=new Set();while(current&&!seen.has(current)){if(current===id)return true;seen.add(current);current=productGroups.find(g=>g.id===current)?.parent;}return false;}));}
export function buildProductIndex(drivers){const index=new Map(productGroups.map(g=>[g.id,[]]));for(const driver of drivers){if(driver.authorized!==true||!driver.categories?.includes('goods'))continue;for(const id of driver.productGroupIds||[])if(index.has(id))index.get(id).push(driver);}return index;}
