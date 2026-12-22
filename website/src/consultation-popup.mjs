export function withConsultationPopup(base,formPage,leadModule,client,css,formModule,intakeModule){
 const route='/book-a-marketing-consultation/';
 const jsPath='/assets/ss-consultation-popup-v3.mjs';
 const cssPath='/assets/ss-consultation-popup-v3.css';
 const fetchPath='/assets/ss-consultation-fetch-v3.mjs';
 const modules={
  [jsPath]:client,
  [fetchPath]:'',
  '/assets/ss-consultation-form-v3.mjs':formModule,
  '/assets/ss-consultation-intake-v3.mjs':intakeModule
 };
 const form=formPage.match(/<form data-inquiry-type="consultation">[\s\S]*?<\/form>/)?.[0];
 const leadFetch=leadModule.match(/async function leadFetch\([\s\S]*?\n(?=const form=)/)?.[0];
 if(!form||!leadFetch)throw Error('Approved consultation form or consent-aware fetch helper missing');
 modules[fetchPath]='export '+leadFetch;
 const labels=[...form.matchAll(/<label\b[^>]*>[\s\S]*?<\/label>/g)].map(m=>m[0]);
 const field=name=>{const label=labels.find(l=>l.includes('name="'+name+'"'));if(!label)throw Error('Approved consultation field missing: '+name);return label};
 const compactForm='<form data-inquiry-type="consultation" method="post"><input type="hidden" name="source_page"><div class="inquiry-grid">'+field('name')+field('phone')+'</div>'+field('message').replace('How can we help?','Message (optional)').replace('rows="4"','rows="2"')+'<details class="ss-consultation-optional"><summary>Add email or website</summary><div class="inquiry-grid">'+field('email')+field('website')+'</div></details>'+field('permission').replace('I agree to be contacted about this enquiry.','<span>Contact me about this request. <a href="/privacy-policy/">Privacy</a></span>')+'<button type="submit" disabled>Send request</button><p data-inquiry-status role="status" aria-live="polite"></p></form>';
 const markup='<dialog id="ss-consultation-dialog" aria-labelledby="ss-consultation-title"><div class="ss-consultation-layout"><aside class="ss-consultation-image" aria-hidden="true"><img src="/assets/blog/community-02-understand-customers-1200.jpg" alt="" width="1200" height="630" loading="lazy" decoding="async"></aside><div class="ss-consultation-panel"><button type="button" data-consultation-close aria-label="Close consultation form">×</button><h2 id="ss-consultation-title">Request a consultation</h2><p data-mode-notice role="status">Loading…</p>'+compactForm+'</div></div></dialog>';
 const target=/\bhref=(['"])(?:https:\/\/sparksprint\.ca)?\/book-a-marketing-consultation\/?(?:[?#][^'"<>]*)?\1/i;
 return {async fetch(request,env,ctx){
  const url=new URL(request.url);
  if(['GET','HEAD'].includes(request.method)&&(url.pathname===cssPath||Object.hasOwn(modules,url.pathname))){
   const isCss=url.pathname===cssPath;
   const body=isCss?css:modules[url.pathname];
   return new Response(request.method==='HEAD'?null:body,{headers:{'content-type':isCss?'text/css; charset=utf-8':'application/javascript; charset=utf-8','cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
  }
  const response=await base.fetch(request,env,ctx);
  if(request.method!=='GET'||response.status!==200||!/^text\/html\b/i.test(response.headers.get('content-type')||''))return response;
  let html=await response.clone().text();
  if(html.includes('id="ss-consultation-dialog"')||/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)||!html.includes('<link rel="canonical" href="https://sparksprint.ca'+url.pathname+'">'))return response;
  const direct=url.pathname===route;
  if(!direct&&!target.test(html))return response;
  if(direct){
   html=html.replace(/<main\b[\s\S]*?<\/main>/i,'<main id="main" class="ss-consultation-direct"><h1>Request a consultation</h1><button type="button" data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog">Open consultation form</button></main>')
    .replace(/<script type="module" src="\/assets\/ss-inquiry-v2.mjs"><\/script>/g,'')
    .replace('<body','<body data-consultation-autostart');
  }
  html=html.replace(/<a\b[^>]*>/gi,tag=>target.test(tag)&&!tag.includes('data-ss-consultation')?tag.replace(/>$/,' data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog">'):tag);
  // Existing same-origin scripts/connect rules remain; enable form actions only on pages with this approved form.
  html=html.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g,(_,policy)=>'<meta http-equiv="Content-Security-Policy" content="'+policy.replace(/form-action 'none'/g,"form-action 'self'").replace(/script-src 'none'/g,"script-src 'self'")+'">');
  html=html.replace('</head>','<link rel="stylesheet" href="'+cssPath+'"><script type="module" src="'+jsPath+'"></script></head>').replace('</body>',markup+'</body>');
  const headers=new Headers(response.headers);
  for(const key of ['content-length','content-encoding','etag','last-modified'])headers.delete(key);
  const csp=headers.get('content-security-policy');
  if(csp)headers.set('content-security-policy',csp.replace(/form-action 'none'/g,"form-action 'self'").replace(/script-src 'none'/g,"script-src 'self'"));
  headers.set('cache-control','public, max-age=0, must-revalidate');
  return new Response(html,{status:response.status,statusText:response.statusText,headers});
 }};
}
