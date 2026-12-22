import {attachInquiryForm} from '/assets/ss-consultation-form-v3.mjs';
import {leadFetch} from '/assets/ss-consultation-fetch-v3.mjs';

export function withConsultationSource(payload,sourcePage){
 const url=new URL(sourcePage,'https://sparksprint.ca');
 if(url.origin!=='https://sparksprint.ca'||url.pathname.length>300)throw Error('Invalid consultation source');
 const note='Source page: '+url.origin+url.pathname;
 const message=String(payload.fields?.message||'').slice(0,1000-note.length-2).trim();
 return {...payload,fields:{...payload.fields,message:(message?message+'\n\n':'')+note}};
}

const dialog=document.getElementById('ss-consultation-dialog');
if(dialog){
 const form=dialog.querySelector('form'),notice=dialog.querySelector('[data-mode-notice]');
 const canonical=document.querySelector('link[rel="canonical"]')?.href||location.href;
 const sourceUrl=new URL(canonical),sourcePage='https://sparksprint.ca'+sourceUrl.pathname;
 const sourceField=form.querySelector('input[name="source_page"]');
 sourceField.value=sourcePage;sourceField.defaultValue=sourcePage;
 form.querySelector('textarea[name="message"]').maxLength=1000-('Source page: '+sourcePage).length-2;
 form.addEventListener('invalid',event=>{const details=event.target.closest('details');if(details)details.open=true;},true);
 async function consultationFetch(input,init){
  const url=new URL(String(input),location.origin);
  if(url.origin===location.origin&&url.pathname==='/offers/assets/api/public/inquiries'&&init?.method==='POST'){
   init={...init,body:JSON.stringify(withConsultationSource(JSON.parse(init.body),sourcePage))};
  }
  return leadFetch(input,init);
 }
 let opener=null,ready=false,initializing=null;
 async function prepare(){
  if(ready)return;
  if(initializing)return initializing;
  initializing=(async()=>{
   notice.hidden=false;notice.textContent='Loading…';
   try{
    const response=await fetch('/offers/assets/api/config',{cache:'no-store'});
    const config=await response.json();
    if(!response.ok||config.mode!=='live')throw Error('Unavailable');
    attachInquiryForm({form,origin:location.origin,fetcher:consultationFetch});
    ready=true;
    form.querySelector('button[type="submit"]').disabled=false;
    notice.textContent='';notice.hidden=true;
   }catch{
    notice.hidden=false;notice.textContent='Form temporarily unavailable. Reopen to retry or call (289) 799-4277.';
   }finally{initializing=null;}
  })();
  return initializing;
 }
 function open(trigger){
  if(dialog.open)return;
  opener=trigger||document.activeElement;
  dialog.showModal();
  document.body.classList.add('ss-consultation-open');
  form.querySelector('input[name="name"]').focus({preventScroll:true});
  void prepare();
 }
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const trigger=event.target.closest?.('[data-ss-consultation]');
  if(!trigger)return;
  event.preventDefault();open(trigger);
 });
 dialog.querySelector('[data-consultation-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
 dialog.addEventListener('close',()=>{
  document.body.classList.remove('ss-consultation-open');
  if(opener?.isConnected)opener.focus({preventScroll:true});
 });
 if(document.body.hasAttribute('data-consultation-autostart'))open(document.querySelector('[data-ss-consultation]'));
}
