import {submitInquiry} from './intake.mjs';
// Mount only into an existing approved form; no secret or direct ad SDK in browser.
export function attachInquiryForm({form,origin,tracking,fetcher=fetch,generateId=()=>crypto.randomUUID()}){
 const status=form.querySelector('[data-inquiry-status]'),button=form.querySelector('button[type=submit]');
 let requestId=generateId(),pending=false;
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(pending||!form.reportValidity())return;pending=true;button.disabled=true;
  try{const data=new FormData(form);const fields={name:String(data.get('name')||'').trim(),phone:String(data.get('phone')||'').trim(),email:String(data.get('email')||'').trim(),website:String(data.get('website')||'').trim(),message:String(data.get('message')||'').trim(),permission:data.get('permission')==='on'};
   const {reference}=await submitInquiry({fetcher,origin,type:form.dataset.inquiryType,fields,requestId,tracking,offerId:form.dataset.offerId});
   status.textContent='Thank you. Your inquiry was saved. Reference: '+reference;form.reset();requestId=generateId();
  }catch{status.textContent='We could not confirm your inquiry. Please try again.'}finally{pending=false;button.disabled=false}
 });
}
export function mountCookieChoices({tracking,doc,banner,settingsButton}){
 const show=()=>{banner.hidden=false};const hide=()=>{banner.hidden=true};
 for(const btn of banner.querySelectorAll('[data-consent]'))btn.addEventListener('click',()=>{tracking.choose(btn.dataset.consent);hide()});
 settingsButton.addEventListener('click',show);if(tracking.choice===null)show();else hide();
}
