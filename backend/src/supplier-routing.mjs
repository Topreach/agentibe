import {productGroups} from './product-groups.mjs';
import {serviceGroups} from './service-groups.mjs';
const normalize=value=>String(value||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function ancestor(id,parent,groups){const seen=new Set();while(id&&!seen.has(id)){if(id===parent)return true;seen.add(id);id=groups.find(g=>g.id===id)?.parent;}return false;}
const translatedAliases={
 office_chairs:['كراسي مكتب','كرسي مكتب','chaises de bureau','sillas de oficina','cadeiras de escritório'],
 laptops:['حاسوب محمول','كمبيوتر محمول','ordinateur portable','ordenador portátil','computadora portátil','computador portátil'],
 mobile_app_development:['تطوير تطبيقات الجوال','تطوير تطبيق جوال',"développement applications mobiles",'desarrollo de aplicaciones móviles','desenvolvimento de aplicativos móveis'],
 web_development:['تطوير المواقع','تطوير موقع','création de sites web','desarrollo web','desenvolvimento web'],
 cloud_hosting:['استضافة سحابية','hébergement cloud','alojamiento en la nube','hospedagem em nuvem'],
 cybersecurity:['الأمن السيبراني','أمن سيبراني','cybersécurité','ciberseguridad','cibersegurança']
};
export function routingGroups(request){const groups=request.category==='goods'?productGroups:request.category==='services'?serviceGroups:[],explicit=request.category==='goods'?request.productGroupIds:request.serviceGroupIds;if(explicit?.length)return {ids:explicit,lookup:groups.filter(g=>explicit.some(id=>ancestor(g.id,id,groups))).map(g=>g.id),mode:'confirmed_groups'};
 const text=' '+normalize(request.searchPhrase)+' ',matches=groups.filter(g=>[...g.aliases,...(translatedAliases[g.id]||[])].some(a=>{const term=normalize(a),singular=term.endsWith('s')?term.slice(0,-1):term;return text.includes(' '+term+' ')||text.includes(' '+singular+' ');})),specific=matches.filter(g=>!matches.some(other=>other.id!==g.id&&ancestor(other.id,g.id,groups))).map(g=>g.id);
 return {ids:specific,lookup:groups.filter(g=>specific.some(id=>ancestor(g.id,id,groups)||ancestor(id,g.id,groups))).map(g=>g.id),mode:specific.length?'description_group_hint':'category_and_location'};
}
// Bounding-box prefilter for a radius search: latitude ±r/111.32°, longitude
// scaled by cos(lat). The engine applies the exact haversine filter afterwards;
// the box only shrinks the SQL candidate scan. A wrap-around or polar box
// keeps just the latitude bound.
export function coordinateBox(lat,lng,radiusKm){const latDelta=radiusKm/111.32,cos=Math.cos(lat*Math.PI/180),lngDelta=cos>0.001?radiusKm/(111.32*cos):180;return {latMin:Math.max(-90,lat-latDelta),latMax:Math.min(90,lat+latDelta),lngMin:lngDelta>=180?-180:Math.max(-180,lng-lngDelta),lngMax:lngDelta>=180?180:Math.min(180,lng+lngDelta)};}
export function coordinateSql(alias,request){if(typeof request.searchLat!=='number'||typeof request.searchLng!=='number')return null;const box=coordinateBox(request.searchLat,request.searchLng,request.searchRadiusKm||50);return {clause:`(${alias}.lat BETWEEN ? AND ? AND ${alias}.lng BETWEEN ? AND ?)`,params:[box.latMin,box.latMax,box.lngMin,box.lngMax]};}
const groupArray=prefix=>`CASE category.value WHEN 'goods' THEN CASE WHEN json_array_length(${prefix}.config,'$.productGroupIds')>0 THEN json_extract(${prefix}.config,'$.productGroupIds') ELSE '["*"]' END WHEN 'services' THEN CASE WHEN json_array_length(${prefix}.config,'$.serviceGroupIds')>0 THEN json_extract(${prefix}.config,'$.serviceGroupIds') ELSE '["*"]' END ELSE '["*"]' END`;
const routingInsert=(src,dst)=>`SELECT ${dst}.id,category.value,groups.value,${dst}.country,${dst}.area,json_extract(${dst}.config,'$.supplierLat'),json_extract(${dst}.config,'$.supplierLng'),${dst}.enabled FROM ${src}`;
export class SupplierRoutingIndex{
 constructor(db){this.db=db;db.exec(`CREATE TABLE IF NOT EXISTS supplier_routing(connection_id TEXT NOT NULL,category TEXT NOT NULL,group_id TEXT NOT NULL,country TEXT NOT NULL,area TEXT NOT NULL,lat REAL,lng REAL,enabled INTEGER NOT NULL,PRIMARY KEY(connection_id,category,group_id));
 CREATE INDEX IF NOT EXISTS supplier_routing_local ON supplier_routing(enabled,country,category,area,group_id,connection_id);
 CREATE INDEX IF NOT EXISTS supplier_routing_foreign ON supplier_routing(enabled,country,category,group_id,connection_id);
 CREATE TABLE IF NOT EXISTS routing_schema(version TEXT PRIMARY KEY);
 CREATE TRIGGER IF NOT EXISTS supplier_routing_insert AFTER INSERT ON commerce_connections BEGIN INSERT OR REPLACE INTO supplier_routing ${routingInsert('json_each(NEW.config,\'$.categories\') category,json_each('+groupArray('NEW')+') groups','NEW')}; END;
 CREATE TRIGGER IF NOT EXISTS supplier_routing_update AFTER UPDATE OF config,country,area,enabled ON commerce_connections BEGIN DELETE FROM supplier_routing WHERE connection_id=NEW.id;INSERT OR REPLACE INTO supplier_routing ${routingInsert('json_each(NEW.config,\'$.categories\') category,json_each('+groupArray('NEW')+') groups','NEW')}; END;
 CREATE TRIGGER IF NOT EXISTS supplier_routing_delete AFTER DELETE ON commerce_connections BEGIN DELETE FROM supplier_routing WHERE connection_id=OLD.id; END;`);
 const columns=db.prepare("SELECT name FROM pragma_table_info('supplier_routing')").all().map(row=>row.name);
 if(!columns.includes('lat')){db.exec("ALTER TABLE supplier_routing ADD COLUMN lat REAL;ALTER TABLE supplier_routing ADD COLUMN lng REAL;UPDATE supplier_routing r SET lat=(SELECT json_extract(c.config,'$.supplierLat') FROM commerce_connections c WHERE c.id=r.connection_id),lng=(SELECT json_extract(c.config,'$.supplierLng') FROM commerce_connections c WHERE c.id=r.connection_id)");}
 db.exec('CREATE INDEX IF NOT EXISTS supplier_routing_geo ON supplier_routing(enabled,category,lat,lng)');
 if(!db.prepare("SELECT 1 FROM routing_schema WHERE version='groups-v1'").get()){db.exec('BEGIN IMMEDIATE');try{db.exec(`INSERT OR REPLACE INTO supplier_routing ${routingInsert('commerce_connections c,json_each(c.config,\'$.categories\') category,json_each('+groupArray('c')+') groups','c')};INSERT INTO routing_schema VALUES('groups-v1');COMMIT;`);}catch(e){db.exec('ROLLBACK');throw e;}}
 }
 // CROSS JOIN keeps the bounded shortlist outermost; an enabled-first join scanned the entire registry.
 query(request,limit=100){const global=request.scope==='global',local=request.scope==='local',country=request.scope==='foreign'?request.supplierCountry:request.buyerCountry,groups=routingGroups(request),params=[request.category],conditions=['enabled=1','category=?'];if(!global){conditions.push('country=?');params.push(country);}const geo=coordinateSql('supplier_routing',request);
  if(local){if(geo){conditions.push('(area=? OR '+geo.clause+')');params.push(String(request.searchArea||'').normalize('NFKC').trim().toLowerCase(),...geo.params);}else{conditions.push('area=?');params.push(String(request.searchArea||'').normalize('NFKC').trim().toLowerCase());}}
  if(groups.lookup.length){conditions.push('group_id IN ('+groups.lookup.map(()=>'?').join(',')+')');params.push(...groups.lookup);}
  // Global ordering keeps nearby candidates inside the SQL shortlist bound;
  // with buyer coordinates, in-radius suppliers rank with the local bucket.
  const order=global?(geo?'CASE WHEN country=? AND (area=? OR '+geo.clause+') THEN 0 WHEN country=? THEN 1 ELSE 2 END, connection_id':'CASE WHEN country=? AND area=? THEN 0 WHEN country=? THEN 1 ELSE 2 END, connection_id'):'connection_id';
  if(global){params.push(country,String(request.searchArea||'').normalize('NFKC').trim().toLowerCase());if(geo)params.push(...geo.params);params.push(country);}
  params.push(limit);const sql=`WITH shortlist AS MATERIALIZED (SELECT DISTINCT connection_id FROM supplier_routing ${global?'':'INDEXED BY '+(local?'supplier_routing_local':'supplier_routing_foreign')} WHERE ${conditions.join(' AND ')} ORDER BY ${order} LIMIT ?) SELECT c.* FROM shortlist s CROSS JOIN commerce_connections c ON c.id=s.connection_id WHERE c.enabled=1 ORDER BY c.id`;return {rows:this.db.prepare(sql).all(...params),groups,sql,params};}
}
