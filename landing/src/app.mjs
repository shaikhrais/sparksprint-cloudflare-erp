import {createMetaPixel} from './meta-pixel.mjs';
import {attachInquiryForm,mountCookieChoices} from './form.mjs';
const config=await fetch('/api/config',{cache:'no-store'}).then(r=>r.json()).catch(()=>({mode:'unavailable'}));
const modeNotice=document.querySelector('#mode-notice'),form=document.querySelector('form'),submit=form.querySelector('button[type=submit]');
const tracking=createMetaPixel({win:window,doc:document,pixelId:config.pixelId,origin:location.origin});
mountCookieChoices({tracking,doc:document,banner:document.querySelector('[data-cookie-banner]'),settingsButton:document.querySelector('[data-cookie-settings]')});
if(config.mode==='qa'&&form.dataset.offerId){modeNotice.textContent='PREVIEW ONLY. This offer is not accepting test or real inquiries.';}
else if(config.mode==='qa'){
 modeNotice.textContent='TEST ONLY. Use the prefilled fictional details. Real customer inquiries are not accepted.';
 const fixture={name:'QA Test Caller',phone:'+12895550100',email:'qa@example.invalid',website:'https://example.invalid',message:'Synthetic campaign test'};
 for(const [key,value] of Object.entries(fixture)){form.elements[key].value=value;form.elements[key].readOnly=true}
 submit.textContent='Submit fictional test inquiry';submit.disabled=false;
}else if(config.mode==='live'){modeNotice.textContent='Complete the form and we will contact you about your request.';submit.disabled=false;}
else modeNotice.textContent='Online intake is not enabled. Please try again later.';
if(config.mode==='live'||(config.mode==='qa'&&!form.dataset.offerId))attachInquiryForm({form,origin:location.origin,tracking});
