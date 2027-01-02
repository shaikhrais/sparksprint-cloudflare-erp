export function withProfessionalWebsite(base,{home,stylesheet,publicPaths}){
 const origin='https://sparksprint.ca',previewHost='sparksprint-public-website.itpro-mohammed.workers.dev';
 const css='/assets/ss-professional-website-v1.css',tag='<link rel="stylesheet" href="'+css+'">';
 const routes=new Set(publicPaths);
 function permitted(u){return u.origin===origin||u.protocol==='https:'&&(u.hostname===previewHost||u.hostname.endsWith('-'+previewHost));}
 function rewrite(html,path){
  if(!html.includes('</head>')||html.includes(tag)||!html.includes('<link rel="canonical" href="'+origin+path+'">')||
   !/<body\b[^>]*class=["'][^"']*\bpublic-(?:home|page)\b/i.test(html))return null;
  let next=html;
  next=next.replace('Some features are under construction. For any enquiries, please ','Need help with your project? Please ');
  if(path==='/'){
   const mains=next.match(/<main\b[^>]*>[\s\S]*?<\/main>/gi)||[];
   if(mains.length!==1||!mains[0].includes('elementor-element-7019e30c')||
      !mains[0].includes('Online Presence Boost')||!mains[0].includes('Total Digital Takeover')||
      /<form\b|<script\b|<dialog\b/i.test(mains[0]))return null;
   next=next.replace(mains[0],()=>home);
   const title='AI &amp; Business Automation, Website Design &amp; Digital Marketing | Spark Sprint Media';
   const desc='Spark Sprint Media in Hamilton helps small businesses improve customer enquiries, website design, digital marketing and practical automation. Request a free assessment.';
   next=next.replace(/<title>[\s\S]*?<\/title>/i,()=>'<title>'+title+'</title>')
    .replace(/<meta name="description" content="[^"]*">/i,()=>'<meta name="description" content="'+desc+'">');
  }
  return next.replace('</head>',tag+'</head>');
 }
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),p=u.pathname,method=req.method;
  if(permitted(u)&&p===css&&!u.search&&['GET','HEAD'].includes(method)){
   return new Response(method==='HEAD'?null:stylesheet,{headers:{'content-type':'text/css; charset=utf-8','cache-control':'public, max-age=31536000, immutable','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow'}});
  }
  const res=await base.fetch(req,env,ctx);
  if(!permitted(u)||method!=='GET'||!routes.has(p)||res.status!==200||!/^text\/html(?:;|$)/i.test(res.headers.get('content-type')||'')||
    (u.origin===origin&&/noindex/i.test(res.headers.get('x-robots-tag')||'')))return res;
  const html=await res.clone().text(),next=rewrite(html,p);
  if(next===null)return res;
  const headers=new Headers(res.headers);
  for(const k of ['content-length','content-encoding','etag','last-modified'])headers.delete(k);
  return new Response(next,{status:res.status,statusText:res.statusText,headers});
 }};
}
