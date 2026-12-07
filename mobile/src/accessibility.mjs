let sequence=0;
export function accessibleDialog(document,title,copy){
 const opener=document.activeElement,d=document.createElement('dialog'),h=document.createElement('h2'),p=document.createElement('p'),close=document.createElement('button'),id='native-dialog-'+(++sequence);
 d.className='native-dialog';h.id=id+'-title';p.id=id+'-description';h.textContent=title;p.textContent=copy;
 d.setAttribute('aria-labelledby',h.id);d.setAttribute('aria-describedby',p.id);d.setAttribute('aria-modal','true');
 close.type='button';close.textContent='Close';close.setAttribute('aria-label','Close '+title);close.onclick=()=>d.close();
 d.addEventListener('close',()=>{d.remove();if(opener?.isConnected)opener.focus();},{once:true});
 d.append(h,p,close);document.body.append(d);d.showModal();return d;
}
export function measureNavigation(nav){const height=Math.ceil(nav.getBoundingClientRect().height);if(height>=48)nav.ownerDocument.documentElement.style.setProperty('--native-nav-height',height+'px');}

export function supplierNavigationAccessibility(document){
 let queued=false,wasOpen=false,pendingTab=null;
 const sync=()=>{queued=false;const menu=document.querySelector('.sdx-menu-button'),sidebar=document.querySelector('.sd-sidebar');if(!menu||!sidebar)return;const open=document.body.classList.contains('sdx-menu-open');sidebar.id='native-supplier-navigation';menu.setAttribute('aria-controls',sidebar.id);menu.setAttribute('aria-expanded',String(open));if(open&&!wasOpen)sidebar.querySelector('.dash-tabs button')?.focus();wasOpen=open;if(pendingTab&&sidebar.querySelector('[data-tab="'+pendingTab+'"][aria-current=page]')){const heading=document.querySelector('.sd-main h1');if(heading){heading.tabIndex=-1;heading.focus();pendingTab=null;}}};
 document.addEventListener('click',event=>{const tab=event.target.closest('[data-tab]');if(tab&&/^[a-z]+$/.test(tab.dataset.tab))pendingTab=tab.dataset.tab;});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('sdx-menu-open')){document.body.classList.remove('sdx-menu-open');document.querySelector('.sdx-menu-button')?.focus();event.preventDefault();}});
 new MutationObserver(()=>{if(!queued){queued=true;queueMicrotask(sync);}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});sync();
}
