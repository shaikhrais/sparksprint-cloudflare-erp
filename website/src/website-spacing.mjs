// Content-preserving, versioned first-party stylesheet for reviewed canonical public pages.
// Canonical host and its known Workers preview only. Private/API/campaign methods unchanged.
function withWebsiteSpacing(base,{publicPaths,stylesheet}){
 const origin='https://sparksprint.ca', asset='/assets/ss-website-spacing-v1.css';
 const previewHost='sparksprint-public-website.itpro-mohammed.workers.dev';
 const routes=new Set(publicPaths);
 const tag='<link rel="stylesheet" href="'+asset+'">';
 const permitted=url=>url.origin===origin||url.protocol==='https:'&&(url.hostname===previewHost||url.hostname.endsWith('-'+previewHost));
 return {async fetch(request,env,ctx){
  const url=new URL(request.url),path=url.pathname;
  if(permitted(url)&&path===asset&&!url.search&&['GET','HEAD'].includes(request.method)){
   return new Response(request.method==='HEAD'?null:stylesheet,{headers:{
    'content-type':'text/css; charset=utf-8','cache-control':'public, max-age=31536000, immutable',
    'x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'
   }});
  }
  const response=await base.fetch(request,env,ctx);
  if(!permitted(url)||request.method!=='GET'||!routes.has(path)||response.status!==200||
     !/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||''))return response;
  if(url.origin===origin&&/noindex/i.test(response.headers.get('x-robots-tag')||''))return response;
  const html=await response.clone().text();
  if(!html.includes('<link rel="canonical" href="'+origin+path+'">')||
     !/<body\b[^>]*class=["'][^"']*\bpublic-(?:home|page)\b/i.test(html)||
     !html.includes('</head>')||html.includes(asset))return response;
  const headers=new Headers(response.headers);
  for(const key of ['content-length','content-encoding','etag','last-modified'])headers.delete(key);
  return new Response(html.replace('</head>',tag+'</head>'),{status:response.status,statusText:response.statusText,headers});
 }};
}
