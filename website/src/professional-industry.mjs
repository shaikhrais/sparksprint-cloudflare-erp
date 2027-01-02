// Original public solution content; these describe design options, not
// claims of current customers, live booking, or measured results.
export const professionalIndustries=[
 {path:'/solutions/clinics/',title:'Website & enquiry workflows for clinics',description:'Plan clear clinic service information, accessible website enquiries and privacy-conscious staff handoff.',lead:'Help people understand services and reach the right team without putting sensitive information into a public assistant.',steps:[['Clear service information','Explain services, opening hours, locations and how to contact the clinic. Keep medical advice outside the website assistant.'],['Enquiry intake','Design an accessible general enquiry form. Avoid patient records, diagnoses and treatment details; establish approved follow-up permission.'],['Staff handoff','Route agreed enquiry types to the appropriate staff member. Staff confirm appointments and handle individual clinical matters.']],trust:'Privacy by design: keep patient records, payment information, clinical advice and account access out of public demonstrations. Review applicable privacy obligations with the clinic before integration.',service:'/web-design/',cta:'Explore website design'},
 {path:'/solutions/home-services/',title:'Customer enquiries for trades & home services',description:'Design service-area pages, quote request journeys and staff-led scheduling for home-service businesses.',lead:'Give customers clear service-area information and a straightforward way to request a quote, without promising automatic booking or pricing.',steps:[['Set expectations','Show service areas, hours, estimate process and how urgent requests should be handled.'],['Collect useful details','Ask for service type and preferred contact method. Get permission before recording follow-up details.'],['Review and follow up','A team member checks the request, service area and estimate or scheduling options. Track completion in an agreed workflow.']],trust:'Illustrative workflow only. Actual estimates, availability, payment and dispatch require business approval; no live scheduling or call is performed here.',service:'/web-design/',cta:'Explore service websites'},
 {path:'/solutions/local-retail/',title:'Digital growth & customer communication for local shops',description:'Make products and store information easier to find, plan useful local content and create consent-aware enquiry journeys.',lead:'Help local customers discover your store, understand your offer and choose the next purchase or enquiry step.',steps:[['Be easy to discover','Publish reliable store hours, location, contact information and useful product or service descriptions.'],['Build useful engagement','Answer recurring customer questions with helpful content and invite voluntary sign-ups.'],['Measure and improve','Review consent-aware website and campaign information, then improve the next useful page or customer action.']],trust:'No invented promotions, stock availability or engagement metrics. Review marketing scope, consent and content with the business before publishing.',service:'/social-media/',cta:'Explore social media'}
];
export function linkProfessionalIndustries(home){
 const links=[
  ['<a class="ss-pro-text-link" href="/web-design/">Explore clinic websites',professionalIndustries[0].path,'Explore clinic solutions'],
  ['<a class="ss-pro-text-link" href="/web-design/">Explore service websites',professionalIndustries[1].path,'Explore trades solutions'],
  ['<a class="ss-pro-text-link" href="/social-media/">Explore local marketing',professionalIndustries[2].path,'Explore local retail solutions']
 ];
 let out=home;
 for(const [before,path,label] of links){if(out.split(before).length!==2)throw Error('industry home link marker mismatch');out=out.replace(before,'<a class="ss-pro-text-link" href="'+path+'">'+label)}
 return out;
}
export function withProfessionalIndustries(base,records,expectedPublicPaths){
 const origin='https://sparksprint.ca',preview='sparksprint-public-website.itpro-mohammed.workers.dev';
 const routes=new Map(records.map(r=>[r.path,r]));
 const expected=new Set(expectedPublicPaths);
 const sitemap='/sitemap-public.xml',shell='/services/';
 if(routes.size!==3||expected.size!==43||records.some(r=>!/^\/solutions\/[a-z-]+\/$/.test(r.path)||expected.has(r.path)))throw Error('industry route scope mismatch');
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const permit=u=>u.origin===origin||u.protocol==='https:'&&(u.hostname===preview||u.hostname.endsWith('-'+preview));
 const ct=(h,type)=>new RegExp('^'+type+'(?:;|$)','i').test(h.get('content-type')||'');
 function once(s,rx,to){const m=s.match(new RegExp(rx.source,rx.flags.includes('g')?rx.flags:rx.flags+'g'));if(m?.length!==1)throw Error('shell marker mismatch');return s.replace(rx,()=>to)}
 function page(r,body){
  const canonical=origin+r.path, title=r.title+' | Spark Sprint Media';
  const oldHead=body.match(/<head>[\s\S]*?<\/head>/)?.[0];
  if(!oldHead||!oldHead.includes('<link rel="canonical" href="'+origin+shell+'">')||/application\/ld\+json/i.test(oldHead))throw Error('unexpected service shell');
  let head=once(oldHead,/<title>[\s\S]*?<\/title>/,'<title>'+esc(title)+'</title>');
  head=once(head,/<link rel="canonical" href="[^"]+">/,'<link rel="canonical" href="'+canonical+'">');
  for(const [kind,key,value] of [['name','description',r.description],['property','og:url',canonical],['property','og:title',title],['property','og:description',r.description],['name','twitter:title',title],['name','twitter:description',r.description]]){
   head=once(head,new RegExp('<meta '+kind+'="'+key+'" content="[^"]*">'),'<meta '+kind+'="'+key+'" content="'+esc(value)+'">');
  }
  const main='<main id="main" class="ss-pro-home"><section class="ss-pro-hero"><div class="ss-pro-shell"><p class="ss-pro-kicker"><a class="ss-pro-text-link" href="/">Home</a> / <a class="ss-pro-text-link" href="/services/">Solutions</a></p><h1>'+esc(r.title)+'</h1><p class="ss-pro-lead">'+esc(r.lead)+'</p><div class="ss-pro-actions"><a class="ss-pro-button ss-pro-primary" href="/offers/">Get a free assessment</a><a class="ss-pro-button ss-pro-secondary" href="/book-a-marketing-consultation/" data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog">Book a consultation</a></div></div></section><section class="ss-pro-shell ss-pro-section"><p class="ss-pro-kicker">Illustrative workflow · no live actions</p><h2>How we can plan the work</h2><div class="ss-pro-services">'+r.steps.map(([label,detail],i)=>'<article class="ss-pro-card"><p class="ss-pro-kicker">0'+(i+1)+'</p><h3>'+esc(label)+'</h3><p>'+esc(detail)+'</p></article>').join('')+'</div><div class="ss-pro-note">'+esc(r.trust)+'</div></section><section class="ss-pro-shell ss-pro-section"><div class="ss-pro-final"><div><h2>Start with your actual needs.</h2><p>Agree the scope before connecting tools, customer data or paid services.</p></div><div class="ss-pro-actions"><a class="ss-pro-button ss-pro-primary" href="/book-a-marketing-consultation/" data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog">Discuss your project</a><a class="ss-pro-button ss-pro-secondary" href="'+esc(r.service)+'">'+esc(r.cta)+'</a></div></div><p class="ss-pro-section-link"><a class="ss-pro-text-link" href="/privacy-policy/">Privacy policy</a> · <a class="ss-pro-text-link" href="/clients/">Portfolio &amp; experience</a> · <a class="ss-pro-text-link" href="/contact-us/">Contact us</a></p></section></main>';
  return once(body.replace(oldHead,()=>head),/<main\b[^>]*>[\s\S]*?<\/main>/i,main);
 }
 function revisedResponse(res,body,head){const headers=new Headers(res.headers);for(const k of ['content-length','content-encoding','etag','last-modified'])headers.delete(k);return new Response(head?null:body,{status:res.status,statusText:res.statusText,headers})}
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),path=u.pathname,head=req.method==='HEAD';
  if(!permit(u)||!['GET','HEAD'].includes(req.method))return base.fetch(req,env,ctx);
  const alias=records.find(r=>path===r.path.slice(0,-1)||path===r.path+'index.html');
  if(alias){const target=new URL(u);target.pathname=alias.path;const headers={'location':target.href,'cache-control':'public, max-age=300'};if(u.origin!==origin)headers['x-robots-tag']='noindex, nofollow';return new Response(null,{status:301,headers})}
  const record=routes.get(path);
  if(record){
   const template=new URL(u);template.pathname=shell;template.search='';
   const res=await base.fetch(new Request(template,{method:'GET',headers:req.headers}),env,ctx);
   if(res.status!==200||!ct(res.headers,'text/html'))return base.fetch(req,env,ctx);
   try{return revisedResponse(res,page(record,await res.clone().text()),head)}catch{return base.fetch(req,env,ctx)}
  }
  if(path!==sitemap)return base.fetch(req,env,ctx);
  const res=await base.fetch(new Request(u,{method:'GET',headers:req.headers}),env,ctx);
  if(res.status!==200||!ct(res.headers,'application/xml'))return base.fetch(req,env,ctx);
  const body=await res.clone().text();
  try{
   const links=[...body.matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
   if(links.length!==expected.size||new Set(links).size!==expected.size||links.some(x=>!expected.has(x)))throw Error('unexpected sitemap');
   return revisedResponse(res,once(body,/<\/urlset>/,records.map(r=>'<url><loc>'+origin+r.path+'</loc></url>').join('')+'</urlset>'),head);
  }catch{return head?revisedResponse(res,body,true):res}
 }};
}
