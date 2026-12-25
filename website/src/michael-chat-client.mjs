const launcher=document.getElementById('ss-michael-launch');
const dialog=document.getElementById('ss-michael-dialog');
if(launcher&&dialog){
 const log=dialog.querySelector('.ss-michael-log'),input=dialog.querySelector('textarea'),form=dialog.querySelector('.ss-michael-compose'),send=form.querySelector('button[type="submit"]'),status=dialog.querySelector('[data-michael-status]');
 const initial=log.firstElementChild.cloneNode(true),menu=dialog.querySelector('[data-michael-menu]'),chat=dialog.querySelector('[data-michael-chat]'),promo=dialog.querySelector('[data-michael-promo]'),modeButton=dialog.querySelector('[data-michael-text-mode]');
 const contact=dialog.querySelector('[data-michael-contact]'),contactForm=contact.querySelector('form'),contactStatus=contact.querySelector('[data-michael-contact-status]');
 const preconnect=dialog.querySelector('[data-michael-preconnect]'),countdown=preconnect.querySelector('[data-michael-countdown]'),skip=preconnect.querySelector('button');
 let pending=null,generation=0,connectCount=0,promoTimer=null;
 function stopIntro(){if(promoTimer!==null){clearInterval(promoTimer);promoTimer=null}}
 function openChat(){stopIntro();menu.hidden=true;contact.hidden=true;preconnect.hidden=true;chat.hidden=false;input.focus({preventScroll:true})}
 function append(who,text,ids=[]){
  const item=document.createElement('div');item.className='ss-michael-message '+(who==='You'?'ss-michael-user':'ss-michael-assistant');
  const label=document.createElement('strong');label.textContent=who;const paragraph=document.createElement('p');paragraph.textContent=text;item.append(label,paragraph);
  if(ids.length){const source=document.createElement('div');source.className='ss-michael-source';source.textContent='Website references: '+ids.join(', ');item.append(source);}
  log.append(item);while(log.children.length>31)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;
 }
 function clearPending(){generation++;stopIntro();if(pending){pending.abort();pending=null}send.disabled=false;input.disabled=false;status.textContent='';promo.hidden=true}
 launcher.addEventListener('click',()=>{if(!dialog.open){menu.hidden=false;contact.hidden=true;preconnect.hidden=true;chat.hidden=true;dialog.showModal();launcher.setAttribute('aria-expanded','true');modeButton.focus({preventScroll:true})}});
 dialog.querySelector('[data-michael-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clearPending();contactForm.reset();contactStatus.textContent='';launcher.setAttribute('aria-expanded','false');launcher.focus({preventScroll:true});});
 dialog.querySelector('[data-michael-reset]').addEventListener('click',()=>{clearPending();log.replaceChildren(initial.cloneNode(true));input.value='';input.focus({preventScroll:true})});
 modeButton.addEventListener('click',()=>{connectCount++;if(connectCount===1||connectCount%3===0){menu.hidden=true;chat.hidden=true;preconnect.hidden=false;let remaining=3;countdown.textContent='Connecting to text chat in 3 seconds…';skip.focus({preventScroll:true});promoTimer=setInterval(()=>{remaining--;if(remaining<=0)openChat();else countdown.textContent='Connecting to text chat in '+remaining+' second'+(remaining===1?'':'s')+'…'},1000)}else openChat()});
 skip.addEventListener('click',openChat);
 dialog.querySelector('[data-michael-back]').addEventListener('click',()=>{clearPending();chat.hidden=true;contact.hidden=true;preconnect.hidden=true;menu.hidden=false;modeButton.focus({preventScroll:true})});
 dialog.querySelector('[data-michael-contact-mode]').addEventListener('click',()=>{stopIntro();menu.hidden=true;preconnect.hidden=true;chat.hidden=true;contact.hidden=false;contactForm.querySelector('input[name=first]').focus({preventScroll:true})});
 dialog.querySelector('[data-michael-contact-back]').addEventListener('click',()=>{contactForm.reset();contactStatus.textContent='';contact.hidden=true;menu.hidden=false;dialog.querySelector('[data-michael-contact-mode]').focus({preventScroll:true})});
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
 for(const button of dialog.querySelectorAll('[data-michael-suggestion]'))button.addEventListener('click',()=>{if(!pending){input.value=button.dataset.michaelSuggestion;input.focus({preventScroll:true})}});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(pending)return;
  const question=input.value.trim();if(!question||question.length>500)return;
  const controller=new AbortController(), current=++generation;pending=controller;send.disabled=true;input.disabled=true;input.value='';status.textContent='Michael is checking website information…';promo.hidden=false;append('You',question);
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch('/api/michael/chat',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({message:question}),signal:controller.signal});
    if(current!==generation)return;
    if(response.status===429){status.textContent='Too many questions right now. Please wait before trying again.';return}
    if(!response.ok)throw Error('unavailable');
    const data=await response.json();if(data?.ok!==true||typeof data.answer!=='string'||data.answer.length>6000)throw Error('invalid');
    const ids=Array.isArray(data.sourceIds)?data.sourceIds.filter(x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/i.test(x)).slice(0,5):[];
    append('Michael · AI',data.answer,ids);status.textContent='Answer received.';
  }catch{if(current===generation){status.textContent='Michael is temporarily unavailable. Please retry or request a consultation.';input.value=question}}
  finally{clearTimeout(timeout);if(current===generation){pending=null;send.disabled=false;input.disabled=false;promo.hidden=true;input.focus({preventScroll:true})}}
 });
}
