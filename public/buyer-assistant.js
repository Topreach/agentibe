(()=>{
 if(document.body.dataset.role!=='buyer'||!['/buy','/buyer/mobile'].includes(location.pathname))return;
 const key='agentibe.buyer.checkin.v1';let prompt=null,timer;
 const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}};
 const save=value=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
 const greetings=['What would you like to buy or book today?','Need a price comparison today?','Planning a gift? Tell me who it is for.','Looking for a local service? Start with what you need.','Have a repair in mind? Let’s prepare your request.','Need supplies for work? Tell me your quantities.','Comparing products? Bring your requirements.','Planning a home upgrade? Let’s explore your options.','Need help finding the right service?','Have a budget in mind? Let’s start there.','Looking for something nearby? Tell me what matters.','Considering overseas suppliers? Let’s plan your request.','Need a quote for a project? Describe your goal.','Shopping for a special occasion?','Want to compare delivery options?','Looking for quality within your budget?','Need a replacement item? A picture can help.','Planning a bulk order? Tell me how many.','Have a product question? Let’s look at the details.','Ready to turn an idea into a buying request?'];
 const controls=document.createElement('aside');controls.className='buyer-assistant-controls';controls.setAttribute('aria-label','Personal assistant settings');
 const install=document.createElement('button');install.type='button';AgentibeLocale.setText(install,'Add Agentibe Buyer Bot');
 const settings=document.createElement('button');settings.type='button';AgentibeLocale.setText(settings,'Morning check-in');controls.append(install,settings);document.body.append(controls);
 const installed=()=>!!window.agentibeNative||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const updateInstall=()=>{install.hidden=installed();};updateInstall();
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;});
 window.addEventListener('appinstalled',()=>{prompt=null;install.hidden=true;});
 const dialog=document.createElement('dialog');dialog.className='buyer-assistant-dialog';document.body.append(dialog);
 const open=(title,text)=>{dialog.replaceChildren();const h=document.createElement('h2'),p=document.createElement('p'),close=document.createElement('button');h.textContent=title;p.textContent=text;close.type='button';AgentibeLocale.setText(close,'Close');close.onclick=()=>dialog.close();dialog.append(h,p,close);dialog.showModal();};
 install.onclick=async()=>{if(prompt){const pending=prompt;prompt=null;await pending.prompt();await pending.userChoice;updateInstall();return;}open('Take Agentibe Buyer Bot with you',/iPhone|iPad|iPod/i.test(navigator.userAgent)?'Open Agentibe in Safari. Tap Share, then Add to Home Screen and choose Open as Web App if offered.':'Open your browser menu and choose Install app or Add to Home screen when available. Installation requires HTTPS or localhost.');};
 settings.onclick=()=>{const state=read();open('Your morning check-in','An optional greeting once each morning, from 9 AM to noon in this device’s local time, while Agentibe is open. This does not enable background push notifications.');const toggle=document.createElement('button');toggle.type='button';toggle.textContent=state.enabled?'Pause morning check-ins':'Enable morning check-ins';toggle.onclick=()=>{if(save({...read(),enabled:!state.enabled})){dialog.close();document.querySelector('.buyer-concierge-card')?.remove();check();}else dialog.querySelector('p').textContent='Your browser could not save this preference. Check-ins remain off.';};dialog.prepend(toggle);};
 function check(){const state=read(),now=new Date(),day=[now.getFullYear(),now.getMonth()+1,now.getDate()].join('-');if(!state.enabled||state.lastDay===day||state.snoozedDay===day||document.hidden||now.getHours()<9||now.getHours()>=12||dialog.open)return;
  if(!save({...state,lastDay:day}))return;
  const card=document.createElement('section');card.className='buyer-concierge-card';card.setAttribute('aria-label','Agentibe morning check-in');const title=document.createElement('strong'),text=document.createElement('p');title.textContent='Good morning · Agentibe Assistant';text.textContent=greetings[Math.floor(now.getTime()/86400000)%greetings.length];
  const ask=document.createElement('button'),skip=document.createElement('button'),pause=document.createElement('button');for(const b of[ask,skip,pause])b.type='button';ask.textContent='Ask Agentibe';skip.textContent='Not today';pause.textContent='Pause morning check-ins';
  ask.onclick=()=>{card.remove();const input=document.getElementById('buyer-chat-message');if(input){input.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});input.focus();}};
  skip.onclick=()=>{save({...read(),snoozedDay:day});card.remove();};pause.onclick=()=>{save({...read(),enabled:false});card.remove();};card.append(title,text,ask,skip,pause);document.body.append(card);
  clearTimeout(timer);timer=setTimeout(()=>{if(!card.contains(document.activeElement))card.remove();},15000);
 }
 window.addEventListener('storage',()=>{if(!read().enabled)document.querySelector('.buyer-concierge-card')?.remove();});
 document.addEventListener('visibilitychange',check);setInterval(check,60000);check();
})();
