export const serviceGroups=Object.freeze([
 {id:'software_development',label:'Software development',aliases:['software development','custom software'],parent:null},
 {id:'mobile_app_development',label:'Mobile app development',aliases:['mobile app development','mobile application development','android app development','ios app development'],parent:'software_development'},
 {id:'web_development',label:'Web development',aliases:['web development','website development'],parent:'software_development'},
 {id:'web_application_development',label:'Web application development',aliases:['web application development','web app development','saas development'],parent:'web_development'},
 {id:'ai_automation',label:'AI and chatbot development',aliases:['chatbot development','ai development','ai automation','ai and chatbot development','ai assistants and automation'],parent:'software_development'},
 {id:'plugin_development',label:'Plugin development',aliases:['plugin development','extension development'],parent:'software_development'},
 {id:'cybersecurity',label:'Cybersecurity services',aliases:['cybersecurity','cyber security','security assessment','penetration testing'],parent:null},
 {id:'cloud_hosting',label:'Server and cloud hosting',aliases:['server hosting','cloud hosting','web hosting','managed hosting','vps hosting','dedicated servers','cloud infrastructure'],parent:null},
 {id:'data_services',label:'Data services',aliases:['data services','data service'],parent:null},
 {id:'data_analytics',label:'Data analytics',aliases:['data analytics','data analysis','business intelligence','data engineering'],parent:'data_services'},
 {id:'data_provision',label:'Data feeds and datasets',aliases:['data feeds','data feed','datasets','data api','data licensing'],parent:'data_services'},
 {id:'it_support',label:'IT support',aliases:['it support','technical support','managed it services'],parent:null},
 {id:'design',label:'Design and creative services',aliases:['graphic design','brand design','ui design','ux design','creative services'],parent:null},
 {id:'web_design',label:'Website design',aliases:['website design','web design'],parent:'design'},
 {id:'marketing',label:'Marketing services',aliases:['digital marketing','marketing services','search engine optimization','social media marketing'],parent:null},
 {id:'logistics',label:'Delivery and logistics',aliases:['logistics','freight forwarding','courier services','delivery services'],parent:null},
 {id:'consulting',label:'Business consulting',aliases:['business consulting','management consulting','business consultancy'],parent:null},
 {id:'training',label:'Education and training',aliases:['professional training','training services','online courses','tutoring'],parent:null},
 {id:'repairs',label:'Maintenance and repairs',aliases:['repair services','maintenance services','equipment repair'],parent:null},
 {id:'accounting',label:'Accounting services',aliases:['accounting services','bookkeeping','tax preparation'],parent:null},
 {id:'legal',label:'Legal services',aliases:['legal services','legal advice','legal consulting'],parent:null},
 {id:'cleaning',label:'Cleaning services',aliases:['cleaning services','commercial cleaning','residential cleaning'],parent:null},
 {id:'construction',label:'Construction services',aliases:['construction services','building contractors','renovation services'],parent:null}
]);
const normalize=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
export function validateServiceGroups(ids){if(!Array.isArray(ids)||ids.length>serviceGroups.length||ids.some(id=>!serviceGroups.some(g=>g.id===id))||new Set(ids).size!==ids.length)throw Error('Invalid service group selection');return ids;}
export function groupServiceOfferings(claims){const found=new Map();for(const claim of claims||[]){if(claim.field!=='service_categories'||typeof claim.value!=='string'||typeof claim.quote!=='string'||typeof claim.sourceUrl!=='string')continue;const value=' '+normalize(claim.value)+' ';for(const group of serviceGroups){if(group.aliases.some(alias=>value.includes(' '+normalize(alias)+' '))){if(!found.has(group.id))found.set(group.id,{id:group.id,label:group.label,evidence:[]});found.get(group.id).evidence.push({offering:claim.value,quote:claim.quote,sourceUrl:claim.sourceUrl});}}}return [...found.values()];}
export function groupMatches(requested,offered){return requested.some(id=>offered.some(candidate=>{let current=candidate;const seen=new Set();while(current&&!seen.has(current)){if(current===id)return true;seen.add(current);current=serviceGroups.find(g=>g.id===current)?.parent;}return false;}));}
export function buildServiceIndex(drivers){const index=new Map(serviceGroups.map(g=>[g.id,[]]));for(const driver of drivers){if(driver.authorized!==true||!driver.categories?.includes('services'))continue;for(const id of driver.serviceGroupIds||[])if(index.has(id))index.get(id).push(driver);}return index;}
