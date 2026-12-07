import {OFFER_IDS} from './offers.mjs';
// Standalone browser integration. Do not run alongside a GTM Meta tag.
// The real dataset ID is supplied at deployment, never hard-coded here.
const PUBLIC_PATHS = new Set(['/', '/about/', '/services/', '/clients/', '/contact-us/', '/free-website-seo-audit/', '/social-media/', '/seo/', '/ppc/', '/strategy/', '/web-design/', '/content-marketing/']);
const CONSENT_KEY = 'sparksprint_meta_consent_v2';
export function createMetaPixel({win, doc, pixelId, origin, storage = win.localStorage, session = win.sessionStorage}) {
  const sameOrigin = win.location.origin === origin && /^https:\/\//.test(origin || '');
  const configured = sameOrigin && /^\d{10,20}$/.test(pixelId || '');
  // Allow only a Meta click identifier and fixed campaign attribution labels, not arbitrary query data.
  const allowedQuery = () => {const q=new URLSearchParams(win.location.search);const seen=new Set();for(const [key,value] of q){if(seen.has(key))return false;seen.add(key);if(key==='fbclid'&&/^[A-Za-z0-9_-]{12,250}$/.test(value))continue;if(key==='utm_source'&&['facebook','instagram','meta'].includes(value))continue;if(key==='utm_medium'&&['paid_social','cpc'].includes(value))continue;if(key==='utm_campaign'&&value==='free_website_assessment')continue;return false;}return true;};
  const eligible = () => configured && (PUBLIC_PATHS.has(win.location.pathname)||OFFER_IDS.some(id=>win.location.pathname==='/offers/'+id+'/')) && allowedQuery() && (!win.location.hash || ((win.location.pathname === '/'||OFFER_IDS.some(id=>win.location.pathname==='/offers/'+id+'/')) && ['#request','#sample'].includes(win.location.hash)));
  const get = (s,k) => { try {return s.getItem(k)} catch {return null} };
  const put = (s,k,v) => { try {s.setItem(k,v);return true} catch {return false} };
  let choice = get(storage,CONSENT_KEY), loaded = false; const emitted = new Set();
  if (!['granted','denied'].includes(choice)) choice = null;
  function start() {
    if (!eligible() || choice !== 'granted' || loaded || win.fbq) return false;
    const fbq = function(){if(fbq.callMethod)fbq.callMethod.apply(fbq,arguments);else fbq.queue.push([...arguments])};
    fbq.queue=[];fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';
    win.fbq=win._fbq=fbq;loaded=true;
    fbq('consent','grant');fbq('set','autoConfig',false,pixelId);fbq('init',pixelId);fbq('trackSingle',pixelId,'PageView');
    const script=doc.createElement('script');script.async=true;script.src='https://connect.facebook.net/en_US/fbevents.js';doc.head.appendChild(script);
    return true;
  }
  start();
  return {get choice(){return choice},get loaded(){return loaded},get configured(){return configured},choose(value){
    if(!['granted','denied'].includes(value))throw Error('Invalid consent choice');
    // Persist refusal before reloading. If storage is unavailable, fail closed.
    const persisted=put(storage,CONSENT_KEY,value);choice=persisted?value:'denied';
    if(choice==='granted')start();else if(loaded){win.fbq('consent','revoke');win.location.reload()}
    return choice;
  },recordSaved({type,conversionId,offerId}){
    if(!eligible()||choice!=='granted'||!loaded||!['contact','free_audit','consultation','service_inquiry','registration'].includes(type)||!/^cv_[a-f0-9]{32}$/.test(conversionId||''))return false;
    const key='sparksprint_meta_'+conversionId;if(emitted.has(key)||get(session,key))return false;
    emitted.add(key);put(session,key,'1');
    win.fbq('trackSingle',pixelId,type==='registration'?'CompleteRegistration':'Lead',OFFER_IDS.includes(offerId)?{content_name:offerId}:{}, {eventID:conversionId});return true;
  }};
}
