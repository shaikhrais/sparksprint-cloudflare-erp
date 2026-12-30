// Education-first article presentation: only reviewed public canonicals, no scripts or data collection.
export function withBlogEducation(base, records, revisionDate) {
 const origin='https://sparksprint.ca', preview='sparksprint-public-website.itpro-mohammed.workers.dev';
 const paths=new Map(records.map(r=>[r.path,r])), sitemap='/sitemap-public.xml', archive='/category/beyond-news/';
 const cssPath='/assets/ss-blog-education-v1.css';
 const css='.ss-education-toc,.ss-learning-exercise{border:1px solid #cbd7e4;border-radius:14px;background:#f4f7fb;color:#16243a;padding:clamp(16px,3vw,28px);margin-block:24px;text-align:left}.ss-education-toc>h2,.ss-learning-exercise>h2{color:#142c4a;font-size:clamp(1.25rem,3vw,1.55rem);margin:0 0 12px!important}.ss-education-toc ol{margin:0;padding-left:1.5rem;columns:2;gap:28px}.ss-education-toc li{break-inside:avoid;margin-block:5px}.ss-education-toc a{display:inline-block;padding-block:4px;color:#164f82;text-decoration:underline;text-underline-offset:3px}.ss-education-toc a:focus-visible,.ss-learning-exercise a:focus-visible{outline:2px solid #ad6a12;outline-offset:3px}.ss-learning-exercise .ss-learning-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}.ss-learning-exercise .ss-learning-card{background:white;border-radius:9px;border-left:4px solid #c18a2e;padding:16px;overflow-wrap:anywhere}.ss-learning-exercise .ss-learning-card strong{display:block;margin-bottom:5px;color:#142c4a}.ss-learning-exercise p{margin:0 0 8px!important}.ss-learning-exercise .ss-learning-card p:last-child{margin:0!important}main article h2[id]{scroll-margin-top:calc(96px + env(safe-area-inset-top,0px))}@media(max-width:760px){.ss-education-toc ol{columns:1}.ss-learning-exercise .ss-learning-grid{grid-template-columns:1fr}}';
 if(paths.size!==records.length||!/^20\d{2}-\d{2}-\d{2}$/.test(revisionDate)||records.some(r=>!r.path.startsWith('/')||!r.path.endsWith('/')||![r.outcome,r.scenario,r.task,r.answer].every(v=>typeof v==='string'&&v.length>0)))throw Error('Invalid learning records');
 const permitted=url=>url.origin===origin||(url.protocol==='https:'&&(url.hostname===preview||url.hostname.endsWith('-'+preview)));
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const plain=s=>s.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&apos;|&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
 const dateText=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'long',day:'numeric',timeZone:'UTC'}).format(new Date(revisionDate+'T00:00:00Z'));
 const time='<time datetime="'+revisionDate+'">'+dateText+'</time>';
 const pending=new Set(['/community-07-customer-advocacy-for-small-businesses/','/community-08-small-business-referral-program-design/']);
 const byline=/<p class="(?:byline|ss-blog-byline|ss-editorial-date)">[\s\S]*?<\/p>/;
 const oldToc=/<nav\b[^>]*\bclass="(?:toc|ss-blog-toc)"[^>]*>[\s\S]*?<\/nav>/g;
 function transform(body,r){
  if(!body.includes('<link rel="canonical" href="'+origin+r.path+'">')||body.includes('data-ss-education-toc="v1"'))return body;
  const mainMatch=body.match(/<main\b[^>]*>[\s\S]*?<\/main>/), main=mainMatch?.[0];
  const articleMatch=main?.match(/<article\b[^>]*>[\s\S]*?<\/article>/), previous=articleMatch?.[0];
  if(!previous||!byline.test(previous))throw Error('Missing reviewed article/byline: '+r.path);
  let article=previous.replace(oldToc,'');
  article=article.replace(byline,line=>{
   if(pending.has(r.path)){
    if(!/Published <time[^>]*>[\s\S]*?<\/time>/.test(line))throw Error('Missing scheduled publication date');
    return line.replace(/Published <time[^>]*>[\s\S]*?<\/time>/,'Published '+time);
   }
   if(/Updated <time[^>]*>[\s\S]*?<\/time>/.test(line))return line.replace(/Updated <time[^>]*>[\s\S]*?<\/time>/,'Updated '+time);
   return line.replace('</p>',' · Updated '+time+'</p>');
  });
  const exercise='<section class="ss-learning-exercise" aria-labelledby="ss-learning-heading"><h2 id="ss-learning-heading">Apply what you learned</h2><div class="ss-learning-grid">'+[['Learning outcome',r.outcome],['Illustrative scenario',r.scenario],['Try it yourself',r.task],['Check your answer',r.answer]].map(([label,copy])=>'<div class="ss-learning-card"><strong>'+label+'</strong><p>'+esc(copy)+'</p></div>').join('')+'</div></section>';
  const marker=/<div class="ss-editorial-cta">|<section class="related"/;
  article=marker.test(article)?article.replace(marker,m=>exercise+m):article.replace('</article>',exercise+'</article>');
  const used=new Set([...article.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])), headings=[];
  article=article.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g,(all,attrs,heading)=>{
   const label=plain(heading);if(!label)throw Error('Empty H2 '+r.path);
   let id=attrs.match(/\bid="([^"]+)"/)?.[1];
   if(!id){const prefix='ss-topic-'+(label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)||'section');id=prefix;for(let n=2;used.has(id);n++)id=prefix+'-'+n;used.add(id);attrs+=' id="'+id+'"';}
   if(!/^[a-zA-Z0-9_-]+$/.test(id)||headings.some(h=>h.id===id)||[...article.matchAll(/\bid="([^"]+)"/g)].filter(m=>m[1]===id).length>1)throw Error('Invalid section anchor '+id);
   headings.push({id,label});return '<h2'+attrs+'>'+heading+'</h2>';
  });
  if(headings.length<2)throw Error('Too few teaching sections '+r.path);
  const toc='<nav class="toc" aria-label="Table of contents" data-ss-education-toc="v1"><h2>Table of contents</h2><ol>'+headings.map(h=>'<li><a href="#'+h.id+'">'+esc(h.label)+'</a></li>').join('')+'</ol></nav>';
  article=article.replace(byline,m=>m+toc);
  // Preserve the historical CSS hook while adding the new presentation hook by attribute.
  body=body.replace(main,()=>main.replace(previous,()=>article));
  const headEnd=body.indexOf('</head>'); if(headEnd<0)throw Error('Missing head');
  let head=body.slice(0,headEnd), tail=body.slice(headEnd);
  head+='<link rel="stylesheet" href="'+cssPath+'">';
  const meta=(property)=>'<meta property="'+property+'" content="'+revisionDate+'">';
  const modified=/<meta\b[^>]*property="article:modified_time"[^>]*>/g;
  head=modified.test(head)?head.replace(modified,meta('article:modified_time')):head+meta('article:modified_time');
  if(pending.has(r.path))head=head.replace(/<meta\b[^>]*property="article:published_time"[^>]*>/g,meta('article:published_time'));
  let count=0;
  head=head.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(full,raw)=>{
   const parsed=JSON.parse(raw);for(const item of parsed['@graph']||[parsed])if(item['@type']==='BlogPosting'){count++;item.dateModified=revisionDate;if(pending.has(r.path))item.datePublished=revisionDate;}
   return '<script type="application/ld+json">'+JSON.stringify(parsed).replaceAll('<','\\u003c')+'</script>';
  });
  if(count!==1)throw Error('Expected a single BlogPosting '+r.path);
  return head+tail;
 }
 return {async fetch(request,env,ctx){
  const u=new URL(request.url),p=u.pathname;
  if(permitted(u)&&p===cssPath&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:css.replaceAll('.ss-education-toc','nav[data-ss-education-toc="v1"]'),{headers:{'content-type':'text/css; charset=utf-8','cache-control':'public, max-age=3600','x-robots-tag':'noindex','x-content-type-options':'nosniff'}});
  const response=await base.fetch(request,env,ctx);
  if(!permitted(u)||request.method!=='GET'||response.status!==200||(!paths.has(p)&&p!==sitemap))return response;
  const ct=response.headers.get('content-type')||'';
  if(p===sitemap?!/xml/i.test(ct):!/^text\/html(?:;|$)/i.test(ct))return response;
  if(p!==sitemap&&u.origin===origin&&/noindex/i.test(response.headers.get('x-robots-tag')||''))return response;
  const original=await response.clone().text();
  let updated;
  try{updated=p===sitemap?original.replace(/<url>[\s\S]*?<\/url>/g,m=>{
    const path=m.match(/<loc>https:\/\/sparksprint\.ca([^<]+)<\/loc>/)?.[1];
    if(!paths.has(path)&&path!==archive)return m;
    return /<lastmod>[^<]*<\/lastmod>/.test(m)?m.replace(/<lastmod>[^<]*<\/lastmod>/,'<lastmod>'+revisionDate+'</lastmod>'):m.replace('</url>','<lastmod>'+revisionDate+'</lastmod></url>');
  }):transform(original,paths.get(p));}catch{return response;}
  if(updated===original)return response;
  const headers=new Headers(response.headers);for(const h of ['content-length','content-encoding','etag','last-modified'])headers.delete(h);
  return new Response(updated,{status:response.status,statusText:response.statusText,headers});
 }};
}
