// Offline, additive release patch. Original Worker exports are not stored here.
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const publicExport='export default withApprovedConsentTracking(withVisibleCardEntry(makeWebsiteWorker(withEditorialContent(WEBSITE_ASSETS))));';
const campaignExport='export default mountCampaign(campaignWorker);';
const cookieNotice='Existing WordPress policy reproduced below for reference. This preview uses no optional trackers except on the dedicated opt-in Meta QA page. No checkout, account or forms are active.';
const disclosure='Optional server-side inquiry measurement: if you allow analytics, after a successfully saved inquiry our server sends Google Analytics the inquiry category (contact, free audit, consultation, or service inquiry), a pseudonymous analytics browser and session identifier, and the conversion event. We do not send your name, contact details, website URL, message or CRM reference. Your consent choice is stored locally for up to 180 days and analytics session context is stored for your browser tab. You can decline or withdraw using Privacy preferences; your inquiry will still work. A hashed receipt marker is stored on our server to prevent duplicates and is not sent to Google. Earlier analytics choices must be renewed. Advertising tracking remains off.';
const paths=['/book-a-marketing-consultation/','/contact-us/','/free-website-seo-audit/','/service-enquiry/'];
function one(s,needle,value){if(s.split(needle).length!==2)throw Error('Unexpected source baseline: '+needle.slice(0,80));return s.replace(needle,()=>value)}
export function patchPublic(source){
 const first=source.split('\n')[0];
 if(!first.startsWith('const WEBSITE_ASSETS='))throw Error('Unexpected asset export');
 const assets=JSON.parse(first.slice('const WEBSITE_ASSETS='.length).replace(/;\s*$/,''));
 for(const p of paths)if(!assets[p]?.[0].includes('/assets/inquiry.mjs'))throw Error('Missing reviewed form: '+p);
 if(!assets['/cookie-policy/']?.[0].includes(cookieNotice))throw Error('Missing reviewed disclosure baseline');
 const start=source.indexOf('function withApprovedConsentTracking'),end=source.indexOf('function withEditorialContent');
 if(start<0||end<=start)throw Error('Missing reviewed consent adapter');
 const raw=source.slice(start,end).match(/const code=("(?:[^"\\]|\\.)*"),css=/);
 if(!raw)throw Error('Missing existing consent script');
 let js=JSON.parse(raw[1]);
 const id=js.match(/const id='(G-[A-Z0-9]+)'/)?.[1];
 if(!id)throw Error('No public web stream measurement ID found');
 js=one(js,'ss-analytics-consent-v1','ss-analytics-consent-v2');
 js=one(js,'function clearGA(){','function clearGA(){try{sessionStorage.removeItem("ss-ga-context-v2")}catch{}');
 js=one(js,'Date.now()-v.at<ttl','Number.isFinite(v.at)&&Date.now()-v.at>=0&&Date.now()-v.at<ttl');
 js=one(js,"const s=document.createElement('script');",String.raw`let cid='',sid='';function saveCtx(){if(choice()!=='allow'||!/^\d{1,16}\.\d{1,16}$/.test(cid)||!/^\d{1,13}$/.test(sid)||Number(sid)<=0)return;try{sessionStorage.setItem('ss-ga-context-v2',JSON.stringify({cid,sid,at:Date.now()}))}catch{}}gtag('get',id,'client_id',v=>{cid=String(v??'');saveCtx()});gtag('get',id,'session_id',v=>{sid=String(v??'');saveCtx()});const s=document.createElement('script');`);
 js=one(js,"else{window['ga-disable-'+id]=true;b.hidden=false}","else{window['ga-disable-'+id]=true;clearGA();b.hidden=false}");
 const leadFetch=String.raw`async function leadFetch(input,init){let next=init;try{const u=new URL(String(input),location.origin);const v=JSON.parse(localStorage.getItem('ss-analytics-consent-v2'));if(location.origin==='https://sparksprint.ca'&&u.origin===location.origin&&u.pathname==='/offers/assets/api/public/inquiries'&&init?.method==='POST'&&v?.choice==='allow'&&Number.isFinite(v.at)&&Date.now()-v.at>=0&&Date.now()-v.at<180*86400000){let a;try{a=JSON.parse(sessionStorage.getItem('ss-ga-context-v2'))}catch{}if(!a||!/^\d{1,16}\.\d{1,16}$/.test(a.cid)||!/^\d{1,13}$/.test(a.sid)||Number(a.sid)<=0||!Number.isFinite(a.at)||Date.now()-a.at<0||Date.now()-a.at>1800000){const t=Math.floor(Date.now()/1000);a={cid:crypto.getRandomValues(new Uint32Array(1))[0]+'.'+t,sid:String(t),at:Date.now()};sessionStorage.setItem('ss-ga-context-v2',JSON.stringify(a))}const h=new Headers(init.headers);h.set('X-SS-Analytics-Consent','granted');h.set('X-SS-Analytics-Client',a.cid);h.set('X-SS-Analytics-Session',a.sid);next={...init,headers:h}}}catch{}return fetch(input,next)}`;
 let form=assets['/assets/inquiry.mjs'][0];
 form=one(form,'const form=',leadFetch+'\nconst form=');
 form=one(form,'attachInquiryForm({form,origin:location.origin})','attachInquiryForm({form,origin:location.origin,fetcher:leadFetch})');
 const patch=`
 // Opt-in, privacy-preserving CRM conversion context.
 function withLeadFormAssets(assets){const output={...assets};const modulePath='/assets/ss-inquiry-v2.mjs';output[modulePath]=[${JSON.stringify(form)},assets['/assets/inquiry.mjs'][1]];for(const path of ${JSON.stringify(paths)}){const [page,type]=output[path];if(!page.includes('/assets/inquiry.mjs'))throw new Error('Missing inquiry module');output[path]=[page.replaceAll('/assets/inquiry.mjs',modulePath),type]}const p='/cookie-policy/',[html,type]=output[p];if(!html.includes(${JSON.stringify(cookieNotice)}))throw new Error('Missing policy disclosure target');output[p]=[html.replace(${JSON.stringify(cookieNotice)},${JSON.stringify(disclosure)}),type];return output}
 function withLeadConsent(base){const code=${JSON.stringify(js)},old='/assets/ss-analytics-consent-v1.js',path='/assets/ss-analytics-consent-v2.js';return {async fetch(req,env,ctx){const u=new URL(req.url);if(u.pathname===path&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:code,{headers:{'content-type':'application/javascript; charset=utf-8','cache-control':'public, max-age=3600','x-content-type-options':'nosniff'}});const r=await base.fetch(req,env,ctx);if(req.method!=='GET'||r.status!==200||!/^text\\/html\\b/i.test(r.headers.get('content-type')||''))return r;const html=await r.clone().text();if(!html.includes(old))return r;const h=new Headers(r.headers);for(const k of ['content-length','content-encoding','etag','last-modified'])h.delete(k);return new Response(html.replaceAll(old,path).replace('Optional Google Analytics helps us understand website visits.','Optional Google Analytics helps us understand website visits and completed inquiries. If you allow analytics, only the inquiry category and pseudonymous analytics identifiers are sent after we confirm receipt.'),{status:r.status,headers:h})}}}
 export default withLeadConsent(withApprovedConsentTracking(withVisibleCardEntry(makeWebsiteWorker(withLeadFormAssets(withEditorialContent(WEBSITE_ASSETS))))));`;
 return {source:one(source,publicExport,patch),measurementId:id};
}
export function patchCampaign(source,relay,measurementId){
 if(!/^G-[A-Z0-9]+$/.test(measurementId))throw Error('Invalid public stream ID');
 // Inlining preserves the deployed single-module Worker and avoids modifying existing imports.
 let code=relay.replace(/^export /gm,'');
 for(const [from,to] of Object.entries({TYPES:'SS_TYPES',ORIGIN:'SS_ORIGIN',ENDPOINT:'SS_ENDPOINT',analyticsContext:'ssAnalyticsContext',conversionPayload:'ssConversionPayload',withSavedConversion:'ssWithSavedConversion',sendSavedConversion:'ssSendSavedConversion'})){
   if(new RegExp('\\b'+to+'\\b').test(source))throw Error('Name collision: '+to);
   code=code.replace(new RegExp('\\b'+from+'\\b','g'),to);
 }
 // Derive the non-secret stream ID from the original public tag, not from the repository.
 code=one(code,"||!/^G-[A-Z0-9]+$/.test(env.GA4_MEASUREMENT_ID||'')",'');
 code=one(code,"url.searchParams.set('measurement_id',env.GA4_MEASUREMENT_ID);","url.searchParams.set('measurement_id',"+JSON.stringify(measurementId)+");");
 const patch=code+'\nconst ssCampaign=mountCampaign(campaignWorker);\nexport default {fetch(req,env,ctx){return ssWithSavedConversion(ssCampaign,req,env,ctx,ssSendSavedConversion)},scheduled(event,env,ctx){return ssCampaign.scheduled(event,env,ctx)}};';
 return one(source,campaignExport,patch);
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 const [publicSource,campaignSource,out]=process.argv.slice(2);
 if(!publicSource||!campaignSource||!out)throw Error('Usage: node release-patch.mjs public-before.js campaign-before.mjs NEW-output-directory');
 const publicResult=patchPublic(await fs.readFile(publicSource,'utf8'));
 const relay=await fs.readFile(new URL('relay.mjs',import.meta.url),'utf8');
 const campaign=patchCampaign(await fs.readFile(campaignSource,'utf8'),relay,publicResult.measurementId);
 await fs.mkdir(out,{recursive:false});
 await fs.writeFile(path.join(out,'public-worker.mjs'),publicResult.source,{flag:'wx',mode:0o600});
 await fs.writeFile(path.join(out,'campaign-worker.mjs'),campaign,{flag:'wx',mode:0o600});
 console.log('Wrote two offline patched Worker candidates. No cloud deployment performed.');
}
