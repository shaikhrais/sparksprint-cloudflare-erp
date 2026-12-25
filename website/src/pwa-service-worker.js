/* Spark Sprint first-party PWA: immutable static assets only; no user/API caching. */
const CACHE='spark-sprint-pwa-static-v1';
const PREFIX='spark-sprint-pwa-static-';
const OFFLINE='/pwa/offline-v1.html';
const ASSETS=Object.freeze({
 '/pwa/icon-192-v1.png':'image/png',
 '/pwa/icon-512-v1.png':'image/png',
 '/pwa/maskable-192-v1.png':'image/png',
 '/pwa/maskable-512-v1.png':'image/png',
 '/pwa/apple-touch-icon-v1.png':'image/png',
 '/pwa/icon-32-v1.png':'image/png',
 '/pwa/favicon-v1.ico':'image/x-icon',
 '/pwa/spark-icon-v1.svg':'image/svg+xml',
 '/pwa/install-v1.css':'text/css',
 [OFFLINE]:'text/html'
});
const owns=(key)=>Object.prototype.hasOwnProperty.call(ASSETS,key);
const exactURL=path=>new URL(path,self.location.origin).href;
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  // Download only known versioned public files, with no credentials or redirects.
  const verified=await Promise.all(Object.entries(ASSETS).map(async([path,type])=>{
   const url=exactURL(path),r=await fetch(url,{method:'GET',credentials:'omit',cache:'reload',redirect:'error'});
   if(!r.ok||r.redirected||r.url!==url||String(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!==type)throw Error('Static install asset unavailable');
   return [url,r];
  }));
  const cache=await caches.open(CACHE);for(const [url,r] of verified)await cache.put(url,r);
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET'||request.headers.has('Authorization')||request.headers.has('Range'))return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||url.search||url.hash)return;
 // Never intercept dynamic routes: no API, chat/audio, consultation, forms, private pages, etc.
 if(owns(url.pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   return (await cache.match(exactURL(url.pathname)))??fetch(request);
  })());
  return;
 }
 // No online HTML is cached. Offline static page only for the exact public home navigation.
 if(url.pathname==='/'&&request.mode==='navigate'){
  event.respondWith(fetch(request,{cache:'no-store'}).catch(async()=>{
   const saved=await(await caches.open(CACHE)).match(exactURL(OFFLINE));
   return saved??new Response('Spark Sprint is offline. Reconnect to continue.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
  }));
 }
});
