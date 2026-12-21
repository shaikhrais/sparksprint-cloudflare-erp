// Website-only Worker: campaign routes remain on the separate campaign Worker.
export function makeWebsiteWorker(assets,fetchOrigin=fetch){
 const originalOrigin='https://sparksprint.pages.dev';
 return {async fetch(req){
  const url=new URL(req.url),p=url.pathname;
  const clean=p.endsWith('/index.html')?p.slice(0,-10):p;
  if(clean!==p&&Object.hasOwn(assets,clean))return Response.redirect('https://sparksprint.ca'+clean+url.search,301);
  if(Object.hasOwn(assets,p)&&['GET','HEAD'].includes(req.method)){
   const [body,type]=assets[p];
   return new Response(req.method==='HEAD'?null:body,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Frame-Options':'DENY',...(url.hostname.endsWith('.workers.dev')?{'X-Robots-Tag':'noindex, nofollow'}:{})}});
  }
  // Preserve original assets, private/noindex pages, errors and methods.
  return fetchOrigin(new Request(originalOrigin+p+url.search,req));
 }};
}
