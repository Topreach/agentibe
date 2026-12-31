(()=>{
 const voiceLocale=globalThis.AgentibeLocale||{setText:(node,value)=>(node.textContent=value),setAttribute:(node,name,value)=>node.setAttribute(name,value),text:value=>value};
 let dispose;
 window.mountBuyerVoice=(composer,input,send,isBusy)=>{
  dispose?.();if(document.body.dataset.role!=='buyer')return;
  const Recognition=window.agentibeNative?null:(window.SpeechRecognition||window.webkitSpeechRecognition);
  const button=document.createElement('button');button.type='button';button.className='chat-voice';button.textContent='🎙';voiceLocale.setAttribute(button,"aria-label",'Speak your request');button.setAttribute('aria-pressed','false');voiceLocale.setAttribute(button,"title",'Speak your request');composer.querySelector('.chat-composer-tools').insertBefore(button,send);
  const note=document.createElement('p');note.className='chat-voice-note';note.setAttribute('role','status');note.setAttribute('aria-live','polite');composer.append(note);
  if(!Recognition||!window.isSecureContext){button.disabled=true;voiceLocale.setText(note,'Voice input is unavailable here. Use your keyboard’s dictation or type your request.');dispose=()=>{};return;}
  voiceLocale.setText(note,'Tap the microphone to speak. Your browser may process audio online. Review the text before sending.');
  let recognition=null,active=false,finished=false,timeout;
  const reset=()=>{active=false;clearTimeout(timeout);button.setAttribute('aria-pressed','false');voiceLocale.setAttribute(button,"aria-label",'Speak your request');button.textContent='🎙';};
  const stop=()=>{finished=true;const current=recognition;recognition=null;reset();try{current?.abort();}catch{}};
  button.onclick=()=>{
   if(active){recognition?.stop();button.disabled=true;voiceLocale.setText(note,'Finishing your voice input…');return;}
   if(isBusy()||send.disabled){voiceLocale.setText(note,'Wait for the current reply before speaking.');return;}
   finished=false;const current=new Recognition();recognition=current;current.lang=document.documentElement.lang||navigator.language||'en-US';current.continuous=false;current.interimResults=true;current.maxAlternatives=1;
   active=true;button.setAttribute('aria-pressed','true');voiceLocale.setAttribute(button,"aria-label",'Stop listening');button.textContent='■';voiceLocale.setText(note,'Listening… Tap stop when finished.');
   current.onresult=event=>{if(finished||recognition!==current||!composer.isConnected)return;let interim='';for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i],text=result[0].transcript.trim();if(result.isFinal){const limit=input.maxLength>0?input.maxLength:2000;input.value=(input.value+(input.value&&!/\s$/.test(input.value)?' ':'')+text).slice(0,limit);input.dispatchEvent(new Event('input',{bubbles:true}));voiceLocale.setText(note,input.value.length>=limit?'Request limit reached. Review the text before sending.':'Voice added. Review or edit your request, then send.');}else interim+=text+' ';}if(interim)note.textContent='Hearing: '+interim;};
   current.onerror=event=>{if(finished||recognition!==current)return;const messages={'not-allowed':'Microphone permission was denied. Allow microphone access in browser settings or type instead.','service-not-allowed':'Your browser’s speech service is unavailable. Use keyboard dictation or type instead.','audio-capture':'No microphone is available. Check your device settings.','no-speech':'No speech was detected. Tap the microphone to try again.',network:'Voice recognition could not connect. Check your network or type instead.','language-not-supported':'Voice input does not support the selected language on this browser.'};voiceLocale.setText(note,messages[event.error]||'Voice input stopped. You can try again or type your request.');};
   current.onend=()=>{if(recognition!==current)return;recognition=null;reset();button.disabled=false;if(note.textContent===voiceLocale.text('Listening… Tap stop when finished.')||note.textContent===voiceLocale.text('Finishing your voice input…')||note.textContent.startsWith('Hearing:'))voiceLocale.setText(note,'Listening stopped. Review your request before sending.');};
   try{current.start();timeout=setTimeout(()=>current.stop(),60000);}catch{stop();button.disabled=false;voiceLocale.setText(note,'Voice could not start. Check microphone permission or type your request.');}
  };
  const cancel=()=>{if(active){stop();button.disabled=false;voiceLocale.setText(note,'Voice input stopped. Review your request before sending.');}};
  const hide=()=>{if(document.hidden)cancel();};
  send.addEventListener('click',cancel,true);input.addEventListener('keydown',cancel);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cancel);
  const observer=new MutationObserver(()=>{if(!composer.isConnected)cleanup();});observer.observe(document.body,{childList:true,subtree:true});
  function cleanup(){stop();observer.disconnect();send.removeEventListener('click',cancel,true);input.removeEventListener('keydown',cancel);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cancel);}
  dispose=cleanup;
 };
})();
