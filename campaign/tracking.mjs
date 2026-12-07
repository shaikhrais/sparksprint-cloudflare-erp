// Basic consent mode. Instantiate once per page; no vendor script loads until accepted.
export function createTracking({win,doc,containerId,storage=win.localStorage,session=win.sessionStorage}){
 const configured=/^GTM-[A-Z0-9]+$/.test(containerId||'')&&containerId!=='GTM-PLACEHOLDER';
 const key='sparksprint_optional_tracking_v1';
 const layer=win.dataLayer=win.dataLayer||[];
 // Google expects an Arguments object for the gtag call, not a custom object event.
 function gtag(){layer.push(arguments)}
 const setConsent=(mode,granted)=>gtag('consent',mode,{analytics_storage:granted?'granted':'denied',ad_storage:granted?'granted':'denied',ad_user_data:granted?'granted':'denied',ad_personalization:granted?'granted':'denied'});
 const read=(s,k)=>{try{return s.getItem(k)}catch{return null}};
 const write=(s,k,v)=>{try{s.setItem(k,v);return true}catch{return false}};
 let choice=read(storage,key),loaded=false;const emitted=new Set();
 if(!['granted','denied'].includes(choice))choice=null;
 setConsent('default',false);
 function load(){if(!configured||loaded||choice!=='granted')return;loaded=true;
  layer.push({'gtm.start':Date.now(),event:'gtm.js'});
  const script=doc.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(containerId);doc.head.appendChild(script);
 }
 if(choice==='granted'){setConsent('update',true);load()}
 return {get choice(){return choice},get configured(){return configured},
  choose(value){if(!['granted','denied'].includes(value))throw Error('Invalid consent choice');const wasLoaded=loaded;choice=value;write(storage,key,value);setConsent('update',value==='granted');if(value==='granted')load();else if(wasLoaded)win.location.reload();},
  recordSaved({type,conversionId}){if(!configured||choice!=='granted'||!loaded||!['contact','free_audit','consultation','service_inquiry','registration'].includes(type)||!/^cv_[a-f0-9]{32}$/.test(conversionId||''))return false;
   const k='sparksprint_conversion_'+conversionId;if(emitted.has(k)||read(session,k))return false;emitted.add(k);write(session,k,'1');
   layer.push({event:type==='registration'?'spark_registration_saved':'spark_lead_saved',inquiry_type:type,event_id:conversionId});return true;
  }
 };
}
