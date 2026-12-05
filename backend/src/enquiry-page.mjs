const invalid=message=>{throw Object.assign(Error(message),{status:400});};
export function enquiryPage(db,accountId,{limit=25,cursor=null,websiteId=null}={}){
 if(!Number.isInteger(limit)||limit<1||limit>50)invalid('Choose an enquiry page size between 1 and 50.');
 if(cursor!==null&&(!/^[1-9]\d{0,15}$/.test(String(cursor))||!Number.isSafeInteger(Number(cursor))))invalid('Invalid enquiry page cursor.');
 if(websiteId!==null&&(typeof websiteId!=='string'||!websiteId||websiteId.length>120))invalid('Invalid enquiry website filter.');
 const clauses=["account_id=?","kind='enquiry'"],values=[accountId];
 if(websiteId!==null){clauses.push("json_extract(data,'$.websiteId')=?");values.push(websiteId);}
 if(cursor!==null){clauses.push('rowid<?');values.push(Number(cursor));}
 const rows=db.prepare(`SELECT rowid,data FROM dashboard_records WHERE ${clauses.join(' AND ')} ORDER BY rowid DESC LIMIT ?`).all(...values,limit+1);
 const hasMore=rows.length>limit,selected=rows.slice(0,limit);
 return {items:selected.map(r=>JSON.parse(r.data)),page:{limit,hasMore,nextCursor:hasMore?String(selected.at(-1).rowid):null,websiteId}};
}
