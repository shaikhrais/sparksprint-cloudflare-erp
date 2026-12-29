// Canonical editorial refresh only. No new routes, scripts, analytics or permission changes.
function withEngagementRefresh(base, records, revisionDate) {
 const origin='https://sparksprint.ca', preview='sparksprint-public-website.itpro-mohammed.workers.dev';
 const routes=new Map(records.map(r=>[r.path,r]));
 const archive='/category/beyond-news/', site='/sitemap-public.xml';
 if(routes.size!==records.length||routes.has(archive)||routes.has(site))throw Error('Duplicate editorial refresh path');
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const meta=(key,value,attribute)=>'<meta '+attribute+'="'+key+'" content="'+esc(value)+'">';
 const updateMeta=(head,key,value,attribute='name')=>{
   const tag=new RegExp('<meta\\b(?=[^>]*\\b'+attribute+'="'+key+'")[^>]*>','g');
   const count=[...head.matchAll(tag)].length;
   if(count>1)throw Error('Duplicate '+key);
   return count?head.replace(tag,()=>meta(key,value,attribute)):head.replace('</head>',meta(key,value,attribute)+'</head>');
 };
 const permitted=url=>url.origin===origin||(url.protocol==='https:'&&(url.hostname===preview||url.hostname.endsWith('-'+preview)));
 function article(body,r){
   if(!body.includes('<link rel="canonical" href="'+origin+r.path+'">')||!body.includes('</head>')||body.includes('id="ss-practical-configuration"'))return body;
   let head=body.slice(0,body.indexOf('</head>')+7);
   let tail=body.slice(head.length);
   if(!head.includes('<title>'+esc(r.oldTitle)+'</title>'))throw Error('Unexpected source title for '+r.path);
   const mainMatch=tail.match(/<main\b[^>]*>[\s\S]*?<\/main>/);
   if(!mainMatch)throw Error('No article main '+r.path);
   let main=mainMatch[0];
   const articleStart=main.indexOf('<article');
   const articleEnd=main.indexOf('</article>',articleStart);
   if(articleStart<0||articleEnd<0)throw Error('Missing reviewed article '+r.path);
   let publicArticle=main.slice(articleStart,articleEnd);
   const byline=/<p class="(?:byline|ss-blog-byline|ss-editorial-date)">[\s\S]*?<\/p>/;
   if(!byline.test(publicArticle))throw Error('Missing article byline '+r.path);
   const date='<time datetime="'+revisionDate+'">December 28, 2026</time>';
   publicArticle=publicArticle.replace(byline,m=>{
     // Preserve publishing date and remove only obsolete read-duration estimate or previous update.
     let line=m.replace(/ · \d+ min read/g,'');
     if(line.includes(' · Updated <time'))return line.replace(/ · Updated <time[^>]*>[\s\S]*?<\/time>/,' · Updated '+date);
     if(line.includes('· Updated <time'))return line.replace(/· Updated <time[^>]*>[\s\S]*?<\/time>/,'· Updated '+date);
     if(line.includes('datetime="'+revisionDate+'"'))return line;
     return line.replace('</p>',' · Updated '+date+'</p>');
   });
   const cover=!/<img\b/i.test(main)?'<figure class="ss-editorial-refresh-cover"><img src="'+esc(r.archiveImage)+'" alt="'+esc(r.archiveAlt)+'" width="960" height="640" decoding="async" loading="lazy"><figcaption>Illustrative editorial image.</figcaption></figure>':'';
   publicArticle=publicArticle.replace(byline,m=>m+'<p class="ss-engagement-hook"><strong>'+esc(r.hook)+'</strong> <a href="#ss-practical-configuration">Jump to the practical configuration.</a></p>'+cover);
   // Authored HTML is checked at build time; no user input and no new scripts.
   const section='<section id="ss-practical-configuration" aria-labelledby="ss-practical-heading"><h2 id="ss-practical-heading">'+esc(r.heading)+'</h2>'+r.body+'</section>';
   const marker=/<div class="ss-editorial-cta">|<section class="related"/;
   publicArticle=marker.test(publicArticle)?publicArticle.replace(marker,m=>section+m):publicArticle+section;
   main=main.slice(0,articleStart)+publicArticle+main.slice(articleEnd);
   main=main.replace(/<p class="(?:dek|ss-blog-deck|brand-hero-sub)">[\s\S]*?<\/p>/,m=>m.slice(0,m.indexOf('>')+1)+esc(r.description)+'</p>');
   tail=tail.replace(mainMatch[0],()=>main);
   const title=r.title+' | Spark Sprint';
   head=head.replace(/<title>[\s\S]*?<\/title>/,'<title>'+esc(title)+'</title>');
   head=updateMeta(head,'description',r.description);
   for(const [key,val] of [['og:type','article'],['og:title',title],['og:description',r.description],['og:url',origin+r.path],['article:modified_time',revisionDate]])head=updateMeta(head,key,val,'property');
   for(const [key,val] of [['twitter:card','summary_large_image'],['twitter:title',title],['twitter:description',r.description]])head=updateMeta(head,key,val);
   if(!head.includes('property="og:image"')){
      head=updateMeta(head,'og:image',origin+r.archiveImage,'property');
      head=updateMeta(head,'og:image:alt',r.archiveAlt,'property');
      head=updateMeta(head,'twitter:image',origin+r.archiveImage);
      head=updateMeta(head,'twitter:image:alt',r.archiveAlt);
   }
   let found=false;
   head=head.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,(full,json)=>{
     const obj=JSON.parse(json);
     const graph=obj['@graph']||[obj];
     for(const item of graph)if(item['@type']==='BlogPosting'){
       if(found)throw Error('Duplicate BlogPosting '+r.path);
       found=true;item.description=r.description;item.dateModified=revisionDate;
     }
     return '<script type="application/ld+json">'+JSON.stringify(obj).replaceAll('<','\\u003c')+'</script>';
   });
   if(!found){
     const schema={'@context':'https://schema.org','@type':'BlogPosting',headline:r.h1,description:r.description,url:origin+r.path,mainEntityOfPage:{'@type':'WebPage','@id':origin+r.path},author:{'@type':'Organization',name:'Spark Sprint Media',url:origin+'/about/'},image:[origin+r.archiveImage],dateModified:revisionDate};
     // Original publication date unknown for legacy pages; don't invent one.
     const published=publicArticle.match(/Published <time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1];
     if(published)schema.datePublished=published;
     head=head.replace('</head>','<script type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script></head>');
   }
   return head+tail;
 }
 function listing(body){
   return body.replace(/<article\b[^>]*\bss-blog-list-card\b[^>]*>[\s\S]*?<\/article>/g,card=>{
     const url=card.match(/<h2><a href="([^"]+)"/)?.[1];
     const r=routes.get(url);if(!r)return card;
     // Keep image, alt, URL, episode label and editorial order.
     return card.replace(/(<h2><a href="[^"]+">)[\s\S]*?(<\/a><\/h2>)<p>[\s\S]*?<\/p>/,
       (_,start,end)=>start+esc(r.title)+end+'<p>'+esc(r.description)+'</p>')
       .replace(/(class="ss-blog-list-image" href="[^"]+" aria-label=")[^"]*"/,(_,start)=>start+esc(r.title)+'"');
   });
 }
 function sitemap(body){
   return body.replace(/<url>[\s\S]*?<\/url>/g,m=>{
     const p=m.match(/<loc>https:\/\/sparksprint\.ca([^<]+)<\/loc>/)?.[1];
     if(p===archive)return /<lastmod>[^<]*<\/lastmod>/.test(m)?m.replace(/<lastmod>[^<]*<\/lastmod>/,'<lastmod>2026-12-29</lastmod>'):m.replace('</url>','<lastmod>2026-12-29</lastmod></url>');
     if(!routes.has(p))return m;
     return /<lastmod>[^<]*<\/lastmod>/.test(m)?m.replace(/<lastmod>[^<]*<\/lastmod>/,'<lastmod>'+revisionDate+'</lastmod>'):m.replace('</url>','<lastmod>'+revisionDate+'</lastmod></url>');
   });
 }
 return {async fetch(request,env,ctx){
   const response=await base.fetch(request,env,ctx);
   const url=new URL(request.url),p=url.pathname;
   if(!permitted(url)||request.method!=='GET'||response.status!==200||(!routes.has(p)&&p!==archive&&p!==site))return response;
   const ct=response.headers.get('content-type')||'';
   if(p===site?!/xml/i.test(ct):!/^text\/html(?:;|$)/i.test(ct))return response;
   if(p!==site&&url.origin===origin&&/noindex/i.test(response.headers.get('x-robots-tag')||''))return response;
   const original=await response.clone().text();
   let updated;
   try{updated=routes.has(p)?article(original,routes.get(p)):p===archive?listing(original):sitemap(original);}catch{return response;}
   if(updated===original)return response;
   const headers=new Headers(response.headers);
   for(const k of ['content-length','content-encoding','etag','last-modified'])headers.delete(k);
   return new Response(updated,{status:response.status,statusText:response.statusText,headers});
 }};
}
