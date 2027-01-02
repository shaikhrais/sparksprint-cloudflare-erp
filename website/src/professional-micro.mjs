// Original, progressive public-home interactions; no external dependencies,
// submission, simulated live calls, analytics or account data.
export function enhanceProfessionalHome(home){
 function carousel(mark,group,label,after){
  const rx=new RegExp('<div class="'+mark+'">([\\s\\S]*?)</div>(?='+after+')','g');
  if([...home.matchAll(rx)].length!==1)throw Error('carousel scope changed');
  const id='ss-pro-'+group;
  home=home.replace(rx,(_,cards)=>'<div class="ss-pro-carousel" data-ss-carousel role="region" aria-roledescription="carousel" aria-label="'+label+'"><div class="ss-pro-carousel-controls" data-ss-carousel-controls hidden><span class="ss-pro-carousel-status" data-ss-carousel-status aria-live="polite"></span><div class="ss-pro-carousel-buttons"><button type="button" data-ss-carousel-prev aria-label="Previous '+label.toLowerCase()+'" aria-controls="'+id+'"><span aria-hidden="true">←</span></button><button type="button" data-ss-carousel-next aria-label="Next '+label.toLowerCase()+'" aria-controls="'+id+'"><span aria-hidden="true">→</span></button></div></div><div class="'+mark+' ss-pro-carousel-track" id="'+id+'" data-ss-carousel-track tabindex="0" aria-label="'+label+', horizontal scrolling">'+cards+'</div></div>');
 }
 carousel('ss-pro-industry','industry-carousel','Industry solutions','</section>');
 carousel('ss-pro-services','services-carousel','Digital growth services','<p class="ss-pro-section-link">');
 const marker='<div class="ss-pro-preview-bottom">';
 if(home.split(marker).length!==2)throw Error('demo marker changed');
 return home.replace(marker,'<details class="ss-pro-demo-details"><summary>Explore the sample handoff <span aria-hidden="true">+</span></summary><ol><li>Customer asks about a service.</li><li>Assistant shares approved service information.</li><li>With permission, staff review the next step.</li></ol><p>Illustration only. No message is sent and no live action occurs.</p></details>'+marker);
}
export function withProfessionalMicroInteractions(base,{script,stylesheet,paths}){
 const origin='https://sparksprint.ca',preview='sparksprint-public-website.itpro-mohammed.workers.dev';
 const css='/assets/ss-professional-micro-v1.css',js='/assets/ss-professional-micro-v1.mjs',routes=new Set(paths);
 const cssTag='<link rel="stylesheet" href="'+css+'">',jsTag='<script type="module" src="'+js+'"></script>';
 const permit=u=>u.origin===origin||u.protocol==='https:'&&(u.hostname===preview||u.hostname.endsWith('-'+preview));
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),p=u.pathname;
  if(permit(u)&&!u.search&&[css,js].includes(p)&&['GET','HEAD'].includes(req.method)){
   return new Response(req.method==='HEAD'?null:p===css?stylesheet:script,{headers:{'content-type':p===css?'text/css; charset=utf-8':'application/javascript; charset=utf-8','cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
  }
  const res=await base.fetch(req,env,ctx);
  if(!permit(u)||req.method!=='GET'||!routes.has(p)||res.status!==200||!/^text\/html(?:;|$)/i.test(res.headers.get('content-type')||''))return res;
  const html=await res.clone().text();
  if(!html.includes('</head>')||!html.includes('<link rel="canonical" href="'+origin+p+'">')||!html.includes('class="ss-pro-home"')||html.includes(cssTag))return res;
  const h=new Headers(res.headers);for(const k of ['content-length','content-encoding','etag','last-modified'])h.delete(k);
  return new Response(html.replace('</head>',cssTag+(p==='/'?jsTag:'')+'</head>'),{status:res.status,statusText:res.statusText,headers:h});
 }};
}
