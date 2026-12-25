import {createMichaelVoicePlayer,validateMichaelStockVoice} from '/assets/ss-michael-stock-voice-v1.mjs';
const launcher=document.getElementById('ss-michael-launch');
const dialog=document.getElementById('ss-michael-dialog'),helpLauncher=document.getElementById('ss-michael-help-launch');
if(launcher&&dialog&&helpLauncher){
 const log=dialog.querySelector('.ss-michael-log'),input=dialog.querySelector('textarea'),form=dialog.querySelector('.ss-michael-compose'),send=form.querySelector('button[type="submit"]'),status=dialog.querySelector('[data-michael-status]');
 const initial=log.firstElementChild.cloneNode(true),menu=dialog.querySelector('[data-michael-menu]'),chat=dialog.querySelector('[data-michael-chat]'),promo=dialog.querySelector('[data-michael-promo]'),modeButton=dialog.querySelector('[data-michael-text-mode]');
 const contact=dialog.querySelector('[data-michael-contact]'),contactForm=contact.querySelector('form'),contactStatus=contact.querySelector('[data-michael-contact-status]');
 const preconnect=dialog.querySelector('[data-michael-preconnect]'),countdown=preconnect.querySelector('[data-michael-countdown]'),skip=preconnect.querySelector('button');
 const helpCallout=dialog.querySelector('[data-michael-help-callout]'),helpPanel=dialog.querySelector('[data-michael-help-panel]'),helpReason=helpCallout.querySelector('[data-michael-help-reason]'),helpDetail=helpPanel.querySelector('[data-michael-help-detail]'),helpRetry=helpPanel.querySelector('[data-michael-help-retry]');
 const HELP_MS=30000;
 const audioPanel=dialog.querySelector('[data-michael-audio-panel]'),audio=audioPanel.querySelector('audio'),audioStatus=audioPanel.querySelector('[data-michael-audio-status]');
 const player=createMichaelVoicePlayer(audio);let audioGeneration=0;
 function stopAudio(){audioGeneration++;player.stop();audioPanel.hidden=true;audio.hidden=true;audioStatus.textContent=''}
 async function playClip(reply){const mine=++audioGeneration;audioPanel.hidden=false;audio.hidden=true;audioStatus.textContent='Loading approved Michael voice…';const result=await player.play(reply,'public');if(mine!==audioGeneration)return;if(result.status==='playing'){audio.hidden=false;audioStatus.textContent='Michael · approved voice clip'}else if(result.status==='tap-audio-controls'){audio.hidden=false;audioStatus.textContent='Tap the audio control to play Michael.'}else if(result.status!=='cancelled'){audio.hidden=true;audioStatus.textContent='Michael voice unavailable. The text is still available.'}}
 audioPanel.querySelector('[data-michael-stop-audio]').addEventListener('click',stopAudio);audio.addEventListener('ended',stopAudio);addEventListener('pagehide',stopAudio);
 const introPlay=dialog.querySelector('[data-michael-play-intro]'),waitPlay=dialog.querySelector('[data-michael-play-wait]');
 if(MICHAEL_WAIT_REPLY?.voice){introPlay.hidden=false;waitPlay.hidden=false;introPlay.addEventListener('click',()=>{if(!preconnect.hidden)void playClip(MICHAEL_WAIT_REPLY)});waitPlay.addEventListener('click',()=>{if(pending&&!promo.hidden)void playClip(MICHAEL_WAIT_REPLY)})}
 let pending=null,generation=0,connectCount=0,promoTimer=null,idleTimer=null,activeTimeout=null,lastQuestion='',recoveryMessage='Need a hand? Choose text chat or our optional contact form.';
 helpLauncher.hidden=true;helpLauncher.classList.add('ss-michael-help-ready');
 function hideHelp(){helpLauncher.hidden=true;helpCallout.hidden=true}
 function stopIdle(){if(idleTimer!==null){clearTimeout(idleTimer);idleTimer=null}}
 function showHelp(message){stopIdle();recoveryMessage=message;helpReason.textContent=message;if(dialog.open&&helpPanel.hidden)helpCallout.hidden=false;else if(!dialog.open)helpLauncher.hidden=false}
 function armIdle(){stopIdle();hideHelp();if(!pending&&helpPanel.hidden)idleTimer=setTimeout(()=>showHelp('Need a hand? Open Help for another way to continue.'),HELP_MS)}
 function openMenu(){stopAudio();stopIntro();menu.hidden=false;contact.hidden=true;preconnect.hidden=true;chat.hidden=true;helpPanel.hidden=true;armIdle();modeButton.focus({preventScroll:true})}
 function openContact(){stopAudio();stopIntro();menu.hidden=true;preconnect.hidden=true;chat.hidden=true;helpPanel.hidden=true;contact.hidden=false;armIdle();contactForm.querySelector('input[name=first]').focus({preventScroll:true})}
 function openHelp(){
   stopAudio();   if(pending){if(lastQuestion)input.value=lastQuestion;clearPending();recoveryMessage='The pending question was stopped. Review it and press Send to retry.'}
   stopIntro();stopIdle();hideHelp();menu.hidden=true;contact.hidden=true;preconnect.hidden=true;chat.hidden=true;helpPanel.hidden=false;
   if(!dialog.open){dialog.showModal();launcher.setAttribute('aria-expanded','true')}
   helpDetail.textContent=recoveryMessage;helpRetry.disabled=!lastQuestion;helpPanel.querySelector('[data-michael-help-back]').focus({preventScroll:true})
 }
 helpLauncher.addEventListener('click',event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();openHelp()});
 helpCallout.querySelector('[data-michael-help-open]').addEventListener('click',openHelp);
 helpPanel.querySelector('[data-michael-help-back]').addEventListener('click',openMenu);
 helpPanel.querySelector('[data-michael-help-text]').addEventListener('click',openChat);
 helpPanel.querySelector('[data-michael-help-contact]').addEventListener('click',openContact);
 helpRetry.addEventListener('click',()=>{openChat();input.value=lastQuestion;status.textContent='Question ready. Press Send to retry.'});
 dialog.addEventListener('input',()=>{if(!pending&&helpPanel.hidden)armIdle()});
 armIdle();
 function stopIntro(){if(promoTimer!==null){clearInterval(promoTimer);promoTimer=null}}
 function openChat(){stopAudio();stopIntro();menu.hidden=true;contact.hidden=true;preconnect.hidden=true;helpPanel.hidden=true;chat.hidden=false;armIdle();input.focus({preventScroll:true})}
 function append(who,text,ids=[]){
  const item=document.createElement('div');item.className='ss-michael-message '+(who==='You'?'ss-michael-user':'ss-michael-assistant');
  const label=document.createElement('strong');label.textContent=who;const paragraph=document.createElement('p');paragraph.textContent=text;item.append(label,paragraph);
  if(ids.length){const source=document.createElement('div');source.className='ss-michael-source';source.textContent='Website references: '+ids.join(', ');item.append(source);}
  log.append(item);while(log.children.length>31)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;return item;
 }
 function clearPending(){stopAudio();generation++;stopIntro();if(activeTimeout!==null){clearTimeout(activeTimeout);activeTimeout=null}if(pending){pending.abort();pending=null}send.disabled=false;input.disabled=false;status.textContent='';promo.hidden=true}
 launcher.addEventListener('click',()=>{if(!dialog.open){dialog.showModal();launcher.setAttribute('aria-expanded','true');openMenu()}});
 dialog.querySelector('[data-michael-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clearPending();contactForm.reset();contactStatus.textContent='';helpPanel.hidden=true;armIdle();launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true});});
 dialog.querySelector('[data-michael-reset]').addEventListener('click',()=>{clearPending();log.replaceChildren(initial.cloneNode(true));input.value='';lastQuestion='';armIdle();input.focus({preventScroll:true})});
 modeButton.addEventListener('click',()=>{stopAudio();armIdle();connectCount++;if(connectCount===1||connectCount%3===0){menu.hidden=true;chat.hidden=true;preconnect.hidden=false;let remaining=3;countdown.textContent='Connecting to text chat in 3 seconds…';skip.focus({preventScroll:true});promoTimer=setInterval(()=>{remaining--;if(remaining<=0)openChat();else countdown.textContent='Connecting to text chat in '+remaining+' second'+(remaining===1?'':'s')+'…'},1000)}else openChat()});
 skip.addEventListener('click',openChat);
 dialog.querySelector('[data-michael-back]').addEventListener('click',()=>{clearPending();openMenu()});
 dialog.querySelector('[data-michael-contact-mode]').addEventListener('click',openContact);
 dialog.querySelector('[data-michael-contact-back]').addEventListener('click',()=>{contactForm.reset();contactStatus.textContent='';openMenu()});
 contactForm.addEventListener('submit',event=>{
  event.preventDefault();if(!contactForm.reportValidity())return;
  const fields=new FormData(contactForm),first=String(fields.get('first')||'').trim(),last=String(fields.get('last')||'').trim(),mobile=String(fields.get('mobile')||'').trim(),email=String(fields.get('email')||'').trim();
  if(!first||!last||first.length>49||last.length>49||!/^\d{10}$/.test(mobile)||email.length>200){contactStatus.textContent='Check all four fields before continuing.';return}
  const existing=document.getElementById('ss-consultation-dialog'),target=existing?.querySelector('form'),link=contact.querySelector('[data-michael-consultation]');
  if(!target||!link.hasAttribute('data-ss-consultation')){contactStatus.textContent='The consultation form is not available here. Your details have not been sent. Open the consultation page directly.';return}
  const entries=[['name',first+' '+last],['phone',mobile],['email',email]],inputs=entries.map(([name,value])=>[target.elements.namedItem(name),value]);
  if(inputs.some(([field,value])=>!field||(field.value.trim()&&field.value.trim()!==value))||target.elements.namedItem('permission')?.checked||target.elements.namedItem('website')?.value||target.elements.namedItem('message')?.value){contactStatus.textContent='The existing form has an unfinished draft. Open it directly to review without replacing any details.';return}
  for(const [field,value] of inputs)field.value=value;
  // Existing reviewed form handles consent and the separate explicit submission. No fetch or storage here.
  contactForm.reset();dialog.close();link.click();
 });
 for(const consult of dialog.querySelectorAll('[data-michael-consultation]')){
  if(document.getElementById('ss-consultation-dialog'))consult.setAttribute('data-ss-consultation','');
  consult.addEventListener('click',()=>dialog.close());
 }
 for(const button of dialog.querySelectorAll('[data-michael-suggestion]'))button.addEventListener('click',()=>{if(!pending){input.value=button.dataset.michaelSuggestion;armIdle();input.focus({preventScroll:true})}});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(pending)return;
  const question=input.value.trim();if(!question||question.length>500)return;
  lastQuestion=question;stopAudio();stopIdle();hideHelp();const controller=new AbortController(), current=++generation;pending=controller;send.disabled=true;input.disabled=true;input.value='';status.textContent='Michael is checking website information…';promo.hidden=false;append('You',question);
  const timeout=setTimeout(()=>{if(current!==generation)return;clearPending();input.value=question;status.textContent='No reply within 30 seconds. The request was stopped; choose Help to continue.';showHelp('No reply within 30 seconds. Choose Help.');},HELP_MS);activeTimeout=timeout;
  try{
    const response=await fetch('/api/michael/chat',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({message:question}),signal:controller.signal});
    if(current!==generation)return;stopAudio();
    if(response.status===429){status.textContent='Too many questions right now. Please wait before trying again.';input.value=question;return}
    if(!response.ok)throw Error('unavailable');
    const data=await response.json();if(current!==generation)return;if(data?.ok!==true||typeof data.answer!=='string'||data.answer.length>6000)throw Error('invalid');
    const ids=Array.isArray(data.sourceIds)?data.sourceIds.filter(x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/i.test(x)).slice(0,5):[];
    const item=append('Michael · AI',data.answer,ids);status.textContent='Answer received.';
    // Display text immediately; enable a voice control only after exact source/answer descriptor verification.
    void validateMichaelStockVoice(data,'public').then(voice=>{if(!voice||current!==generation||!item.isConnected||!dialog.open)return;const play=document.createElement('button');play.type='button';play.className='ss-michael-answer-play';play.textContent='▶ Play Michael';play.addEventListener('click',()=>{if(dialog.open&&item.isConnected)void playClip(data)});item.append(play);log.scrollTop=log.scrollHeight}).catch(()=>{});
  }catch{if(current===generation){status.textContent='Michael is temporarily unavailable. Please retry or request a consultation.';input.value=question}}
  finally{clearTimeout(timeout);if(current===generation){pending=null;activeTimeout=null;send.disabled=false;input.disabled=false;promo.hidden=true;armIdle();input.focus({preventScroll:true})}}
 });
}
