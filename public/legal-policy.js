(async()=>{
 const target=document.querySelector('[data-operator-policy]');if(!target)return;
 try{const response=await fetch('/api/public/legal',{cache:'no-store'});if(!response.ok)return;const value=await response.json();if(!value.configured)return;
 document.querySelectorAll('[data-policy-pending]').forEach(element=>element.hidden=true);target.replaceChildren();const heading=document.createElement('h2');heading.textContent='Operator and account retention';target.append(heading);
 for(const text of [value.operatorName,value.operatorAddress,'Operating jurisdiction: '+value.jurisdiction,'Privacy contact: '+value.contactEmail,'Necessary transaction, dispute and audit records are reviewed after '+value.retentionDays+' days. '+value.retentionReason]){const p=document.createElement('p');p.textContent=text;target.append(p);}
 }catch{}
})();
