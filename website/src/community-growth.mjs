// Outer editorial layer: preserve the exact approved education build, and reuse its
// already-rendered article shell and first-party illustration. No new external calls.
export function withCommunityGrowth(base,growth) {
 const origin='https://sparksprint.ca',preview='sparksprint-public-website.itpro-mohammed.workers.dev';
 const archive='/category/beyond-news/',sitemap='/sitemap-public.xml',previous='/community-12-measure-customer-loyalty-small-business/';
 const canonical=origin+growth.path,priorCanonical=origin+previous;
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const permitted=u=>u.origin===origin||(u.protocol==='https:'&&(u.hostname===preview||u.hostname.endsWith('-'+preview)));
 if(!/^\/community-growth-01-[a-z-]+\/$/.test(growth.path)||!/^20\d\d-\d\d-\d\d$/.test(growth.date)||/<(?:script|iframe|form|style|img)\b|\bon\w+\s*=|javascript:/i.test(growth.body)||!growth.headings.length)throw Error('Invalid growth article');
 const dateLabel=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(growth.date+'T00:00:00Z'));
 const exercise='<section class="ss-learning-exercise" aria-labelledby="ss-learning-heading"><h2 id="ss-learning-heading">Apply what you learned</h2><div class="ss-learning-grid">'+[['Learning outcome',growth.outcome],['Illustrative scenario',growth.scenario],['Try it yourself',growth.task],['Check your answer',growth.answer]].map(([l,c])=>'<div class="ss-learning-card"><strong>'+l+'</strong><p>'+esc(c)+'</p></div>').join('')+'</div></section>';
 const headings=[...growth.headings,{id:'ss-learning-heading',label:'Apply what you learned'}];
 const toc='<nav class="toc" aria-label="Table of contents" data-ss-education-toc="v1"><h2>Table of contents</h2><ol>'+headings.map(h=>'<li><a href="#'+esc(h.id)+'">'+esc(h.label)+'</a></li>').join('')+'</ol></nav>';
 const label='Community to Growth · Part 01 (series #13)';
 const card='<article class="brand-service-card ss-editorial-card ss-blog-list-card"><a class="ss-blog-list-image" href="'+growth.path+'" aria-label="'+esc(growth.heading)+'"><img src="'+growth.cover+'" alt="'+esc(growth.alt)+'" width="1200" height="675" decoding="async" loading="lazy"></a><p class="ss-editorial-category">'+label+'</p><h2><a href="'+growth.path+'">'+esc(growth.heading)+'</a></h2><p>'+esc(growth.description)+'</p><a class="ss-editorial-link" href="'+growth.path+'">Read guide <span aria-hidden="true">→</span></a></article>';
 function once(s,re,to){const hits=[...s.matchAll(new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g'))];if(hits.length!==1)throw Error('Unexpected reviewed shell match count: '+re+' = '+hits.length);return s.replace(re,()=>to);}
 function meta(head,key,value){const rx=new RegExp('<meta (?:property|name)="'+key+'" content="[^"]*">','g');return once(head,rx,'<meta '+(key==='description'||key.startsWith('twitter:')?'name':'property')+'="'+key+'" content="'+esc(value)+'">');}
 function article(shell){
  let head=shell.match(/<head>[\s\S]*?<\/head>/)?.[0];if(!head||!head.includes('<link rel="canonical" href="'+priorCanonical+'">'))throw Error('Reviewed shell missing');
  let next=once(head,/<title>[\s\S]*?<\/title>/,'<title>'+esc(growth.title)+'</title>');
  next=once(next,/<link rel="canonical" href="[^"]+">/,'<link rel="canonical" href="'+canonical+'">');
  for(const [key,val] of Object.entries({description:growth.description,'og:title':growth.title,'og:description':growth.description,'og:url':canonical,'twitter:title':growth.title,'twitter:description':growth.description,'article:published_time':growth.date,'article:modified_time':growth.date}))next=meta(next,key,val);
  const schemas=next.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);if(!schemas)throw Error('Missing article schema');
  const graph=JSON.parse(schemas[1]);const post=graph['@graph'].find(x=>x['@type']==='BlogPosting'),crumb=graph['@graph'].find(x=>x['@type']==='BreadcrumbList');
  if(!post||!crumb)throw Error('Missing approved schema fields');
  Object.assign(post,{headline:growth.heading,description:growth.description,url:canonical,mainEntityOfPage:{'@type':'WebPage','@id':canonical},datePublished:growth.date,dateModified:growth.date});
  Object.assign(crumb.itemListElement.at(-1),{name:growth.heading,item:canonical});
  next=once(next,/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'<script type="application/ld+json">'+JSON.stringify(graph).replaceAll('<','\\u003c')+'</script>');
  const main='<main id="main" class="ss-e04"><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="'+archive+'">Blog</a> / Part 01</nav><p class="eyebrow">'+label+'</p><h1>'+esc(growth.heading)+'</h1><p class="dek">'+esc(growth.description)+'</p><p class="byline"><a href="/about/">Spark Sprint Media</a> · Published <time datetime="'+growth.date+'">'+dateLabel+'</time></p>'+toc+'<figure><img src="'+growth.cover+'" width="1200" height="675" alt="'+esc(growth.alt)+'" fetchpriority="high"><figcaption>Illustrative editorial image reused from the community series.</figcaption></figure>'+growth.body+'<nav class="ss-series-navigation" aria-label="Series navigation"><p><a href="'+previous+'">← Previous: Measure customer loyalty</a> · <a href="'+archive+'">All guides</a></p></nav>'+exercise+'</article></main>';
  return once(shell.replace(head,()=>next),/<main\b[^>]*>[\s\S]*?<\/main>/,main);
 }
 function response(body,res,head=false){const headers=new Headers(res.headers);for(const k of ['content-length','content-encoding','etag','last-modified'])headers.delete(k);return new Response(head?null:body,{status:res.status,statusText:res.statusText,headers});}
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),p=u.pathname,method=req.method;
  if(!permitted(u)||!['GET','HEAD'].includes(method))return base.fetch(req,env,ctx);
  if(p===growth.path.slice(0,-1)||p===growth.path+'index.html'){
   const target=new URL(u);target.pathname=growth.path;
   const headers={'location':target.href,'cache-control':'public, max-age=300'};
   if(u.origin!==origin)headers['x-robots-tag']='noindex, nofollow';
   return new Response(null,{status:301,headers});
  }
  if(![growth.path,archive,sitemap,previous].includes(p))return base.fetch(req,env,ctx);
  if(p===growth.path){
   const source=new URL(req.url);source.pathname=previous;
   const shell=await base.fetch(new Request(source,{method:'GET',headers:req.headers}),env,ctx);
   if(shell.status!==200||!/^text\/html/i.test(shell.headers.get('content-type')||''))return base.fetch(req,env,ctx);
   try{return response(article(await shell.text()),shell,method==='HEAD');}catch{return base.fetch(req,env,ctx);}
  }
  const res=await base.fetch(req,env,ctx);
  if(method==='HEAD'||res.status!==200)return res;
  const body=await res.clone().text();
  if(body.includes(canonical)||body.includes('href="'+growth.path+'"'))return res;
  try{
   if(p===archive){const cards=[...body.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)];const prev=cards.filter(x=>x[0].includes('href="'+previous+'"'));if(prev.length!==1)throw Error('Previous card missing');return response(body.replace(prev[0][0],()=>prev[0][0]+card),res);}
   if(p===previous)return response(once(body,/<section class="ss-learning-exercise"[^>]*>/,'<nav aria-label="Next chapter"><p><a href="'+growth.path+'">Next: Turn customer questions into useful content →</a></p></nav><section class="ss-learning-exercise" aria-labelledby="ss-learning-heading">'),res);
   if(p===sitemap){const revised=body.replace(/<url><loc>https:\/\/sparksprint\.ca\/category\/beyond-news\/<\/loc><lastmod>[^<]+<\/lastmod><\/url>/,m=>m.replace(/<lastmod>[^<]+<\/lastmod>/,'<lastmod>'+growth.date+'</lastmod>'));return response(once(revised,/<\/urlset>/,'<url><loc>'+canonical+'</loc><lastmod>'+growth.date+'</lastmod></url></urlset>'),res);}
  }catch{return res;}
  return res;
 }};
}
