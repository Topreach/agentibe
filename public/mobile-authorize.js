(()=>{
 const key='agentibe.mobile.approval',fragment=new URLSearchParams(location.hash.slice(1)),incoming=fragment.get('code');
 if(incoming){sessionStorage.setItem(key,incoming);history.replaceState(null,'','/mobile/authorize');}
 const code=sessionStorage.getItem(key),status=document.getElementById('status'),description=document.getElementById('description'),approve=document.getElementById('approve'),login=document.getElementById('login');
 const call=async(path,input)=>{const r=await fetch(path,input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{cache:'no-store'}),data=await r.json();if(!r.ok)throw Error(data.error||'Device request unavailable.');return data;};
 (async()=>{try{const request=await call('/api/mobile-access?code='+encodeURIComponent(code||''));if(request.approved){description.textContent='This request has already been approved. Return to the app.';return;}
 document.getElementById('permissions').textContent=request.role==='buyer'?'This app can access your buyer account, conversations and orders, and send the actions you confirm. You pay on the supplier website.':'This app can access your company dashboard, respond to buyers and manage your website connections. It does not grant administrator access.';
 const session=await call('/api/'+request.role+'-session');description.textContent='Connect Agentibe '+(request.role==='buyer'?'Buyer Bot':'Seller Bot')+' on your device.';
 if(!session.user){status.textContent='Sign in with the account you want to use in this app.';login.href='/'+request.role+'/login?returnTo='+encodeURIComponent('/mobile/authorize');login.hidden=false;return;}
 status.textContent='Continue as '+session.user.email;approve.hidden=false;approve.onclick=async()=>{approve.disabled=true;try{await call('/api/mobile-access',{action:'approve',code,role:request.role});sessionStorage.removeItem(key);approve.hidden=true;description.textContent='Device approved. Return to the Agentibe app to finish signing in.';status.textContent='You can close this browser page.';}catch(error){status.textContent=error.message;approve.disabled=false;}};
 }catch(error){description.textContent='We could not connect this device.';status.textContent=error.message;}})();
})();
