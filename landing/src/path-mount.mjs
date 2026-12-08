// Keep campaign SEO slugs while routing only /offers/ and /guides/.
export function mountCampaign(worker) {
 const origin='https://sparksprint.ca',legacy='https://campaign.sparksprint.ca';
 const path=p=>p==='/'||p.startsWith('/#')||p.startsWith('/?')?'/offers/'+p.slice(1):/^\/(offers|guides)(\/|$)/.test(p)?p:'/offers/assets'+p;
 const rewrite=text=>text.replace(/https:\/\/campaign\.sparksprint\.ca(\/[^\s"'<>\\)]*)?/g,(_,p)=>origin+path(p||'/'))
 .replace(/(["'`])\/(?!\/)([^"'`\s<>]*)\1/g,(_,q,p)=>q+path('/'+p)+q)
 .replace(/url\(\/(?!\/)([^)\s]*)/g,(_,p)=>'url('+path('/'+p));
 return {
  async fetch(req,env,ctx) {
   const url=new URL(req.url);
   const redirect=p=>new Response(null,{status:308,headers:{Location:origin+path(p)+url.search,'Cache-Control':'no-store'}});
   if(url.origin===legacy)return redirect(url.pathname);
   if(url.origin!==origin)return worker.fetch(req,env,ctx);
   if(url.pathname==='/dsfs'||url.pathname.startsWith('/dsfs/'))return redirect(url.pathname.slice(5)||'/');
   if(url.pathname==='/offers')return redirect('/');
   if(!url.pathname.startsWith('/offers/')&&!url.pathname.startsWith('/guides/'))return new Response('Not found',{status:404});
   const sentOrigin=req.headers.get('Origin');
   if(sentOrigin&&sentOrigin!==origin)return Response.json({error:'Origin not allowed'},{status:403,headers:{'Cache-Control':'no-store'}});
   if(!['GET','HEAD','OPTIONS'].includes(req.method)&&sentOrigin!==origin)return Response.json({error:'Origin not allowed'},{status:403,headers:{'Cache-Control':'no-store'}});
   const p=url.pathname==='/offers/'?'/':url.pathname.startsWith('/offers/assets/')?url.pathname.slice('/offers/assets'.length):url.pathname;
   const requestHeaders=new Headers(req.headers);if(sentOrigin)requestHeaders.set('Origin',legacy);
   const forwarded=new Request(legacy+p+url.search,new Request(req,{headers:requestHeaders}));
   const result=await worker.fetch(forwarded,env,ctx),responseHeaders=new Headers(result.headers);
   const location=responseHeaders.get('Location');
   if(location)responseHeaders.set('Location',location.startsWith('/')?origin+path(location):rewrite(location));
   const type=responseHeaders.get('Content-Type')||'';
   if(!type.startsWith('image/')&&/text\/|javascript|xml|json/.test(type)) {
    const content=rewrite(await result.text());responseHeaders.delete('Content-Length');responseHeaders.delete('Content-Encoding');
    return new Response(content,{status:result.status,headers:responseHeaders});
   }
   return new Response(result.body,{status:result.status,headers:responseHeaders});
  },
  scheduled(event,env,ctx){return worker.scheduled?.(event,env,ctx)}
 };
}
