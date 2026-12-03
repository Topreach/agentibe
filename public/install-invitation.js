(()=>{
 if(!['/','/index.html','/buy','/buyer/mobile'].includes(location.pathname))return;
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
 const key='agentibe.install-invitation.dismissed-until';let deferred=null;
 window.addEventListener('beforeinstallprompt',event=>{if(location.pathname==='/'||location.pathname==='/index.html'){event.preventDefault();deferred=event;}});
 const dismiss=()=>{try{localStorage.setItem(key,String(Date.now()+7*86400000));}catch{}card.remove();};
 try{if(Number(localStorage.getItem(key))>Date.now())return;}catch{}
 const card=document.createElement('aside');card.className='agentibe-install-invitation';card.setAttribute('aria-label','Install Agentibe');
 const title=document.createElement('strong'),text=document.createElement('p'),add=document.createElement('button'),later=document.createElement('button');title.textContent='Keep Agentibe Buyer Bot close';text.textContent='Add your AI Buyer Assistant to your phone or laptop for quick access.';add.type=later.type='button';add.textContent='Add to your device';later.textContent='Not now';later.onclick=dismiss;
 add.onclick=async()=>{const buyerButton=document.querySelector('.buyer-assistant-controls button');if(buyerButton){card.remove();buyerButton.click();return;}if(deferred){const pending=deferred;deferred=null;await pending.prompt();const result=await pending.userChoice;if(result.outcome==='accepted')card.remove();else dismiss();return;}text.textContent=/iPhone|iPad|iPod/i.test(navigator.userAgent)?'In Safari, tap Share → Add to Home Screen. Choose Open as Web App if offered.':'Open your browser menu → Install Agentibe or Add to Home screen, if available. You can also open the Buyer Assistant to continue.';add.textContent='Open Buyer Assistant';add.onclick=()=>{location.href='/buyer/mobile';};};
 card.append(title,text,add,later);document.body.append(card);window.addEventListener('appinstalled',()=>card.remove());
})();
