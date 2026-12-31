(()=>{
 const homepage=['/','/index.html'].includes(location.pathname);
 const buyerPage=['/buy','/buyer/mobile'].includes(location.pathname);
 const appsPage=location.pathname==='/apps';
 if(!homepage&&!buyerPage&&!appsPage)return;
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const key='agentibe.install-invitation.dismissed-until';
 let deferred=null,card=null,dismissedForPage=false,installed=standalone();
 const markInstalled=()=>{for(const button of document.querySelectorAll('[data-install-agentibe]')){button.disabled=true;AgentibeLocale.setText(button,'Already installed');}};
 if(installed)markInstalled();
 const remove=()=>{card?.remove();card=null;};
 const dismissed=()=>{try{return Number(localStorage.getItem(key))>Date.now();}catch{return false;}};
 const dismiss=()=>{dismissedForPage=true;try{localStorage.setItem(key,String(Date.now()+7*86400000));}catch{}remove();};
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;});
 window.addEventListener('appinstalled',()=>{installed=true;deferred=null;remove();markInstalled();});
 function show(manual=false){
  if(card||installed||standalone()||document.visibilityState==='hidden'||!manual&&(dismissedForPage||dismissed()))return;
  card=document.createElement('aside');card.className='agentibe-install-invitation';AgentibeLocale.setAttribute(card,"aria-label",'Install Agentibe');
  const title=document.createElement('strong'),text=document.createElement('p'),actions=document.createElement('div'),add=document.createElement('button'),later=document.createElement('button');
  AgentibeLocale.setText(title,'Keep Agentibe within reach');
  AgentibeLocale.setText(text,'Add Buyer Bot to your home screen for quick access. You can keep using the website without installing.');
  actions.className='install-invitation-actions';add.type=later.type='button';AgentibeLocale.setText(add,'Add to your device');AgentibeLocale.setText(later,'Not now');later.onclick=dismiss;
  add.onclick=async()=>{
   if(deferred){
    const pending=deferred;deferred=null;add.disabled=true;
    try{await pending.prompt();const result=await pending.userChoice;if(result.outcome==='accepted')remove();else dismiss();}
    catch{add.disabled=false;AgentibeLocale.setText(text,'Installation could not open. You can try again from Apps & extensions.');}
    return;
   }
   AgentibeLocale.setText(text,/iPhone|iPad|iPod/i.test(navigator.userAgent)?'In Safari, tap Share, then Add to Home Screen. Choose Open as Web App if offered.':'Use your browser menu to choose Install Agentibe or Add to Home screen, when available.');
   AgentibeLocale.setText(add,'Open Buyer Bot');add.onclick=()=>{location.href='/buyer/mobile';};
  };
  actions.append(add,later);card.append(title,text,actions);document.body.append(card);
 }
 // Loading the homepage does not obstruct its hero with an install invitation.
 if(homepage)window.addEventListener('scroll',()=>{
  if(window.scrollY<Math.max(240,window.innerHeight/2))return;
  const hero=document.querySelector('.hero');if(hero&&hero.getBoundingClientRect().bottom>0)return;
  const overview=document.querySelector('#agentibe-overview'),video=document.querySelector('#overview-video');
  if(video&&!video.paused)return;
  if(overview){const bounds=overview.getBoundingClientRect();if(bounds.top<window.innerHeight&&bounds.bottom>0)return;}
  show();
 },{passive:true});
 document.addEventListener('play',event=>{if(event.target?.id==='overview-video')remove();},true);
 if(buyerPage)document.addEventListener('pointerup',event=>{
  if(event.target.closest('input,textarea,select,[contenteditable],dialog,.agentibe-install-invitation'))return;
  show();
 });
 // Explicit install remains available after dismissing the automatic invitation.
 document.addEventListener('click',event=>{
  if(!event.target.closest('[data-install-agentibe]'))return;
  event.preventDefault();show(true);
 });
})();
