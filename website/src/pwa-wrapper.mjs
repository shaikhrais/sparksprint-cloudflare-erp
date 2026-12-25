// PWA metadata and safe static routes only. All other site/Michael behavior delegates unchanged.
function withSparkSprintPwa(base,{publicPaths,assets,serviceWorker,manifest,client,stylesheet,offline}){
 const routes=new Set(publicPaths),origin='https://sparksprint.ca';
 const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const textAssets={
  '/manifest.webmanifest':{body:manifest,type:'application/manifest+json; charset=utf-8',cache:'public, max-age=0, must-revalidate'},
  '/sw.js':{body:serviceWorker,type:'application/javascript; charset=utf-8',cache:'no-store'},
  '/pwa/install-v1.mjs':{body:client,type:'application/javascript; charset=utf-8',cache:'public, max-age=86400'},
  '/pwa/install-v1.css':{body:stylesheet,type:'text/css; charset=utf-8',cache:'public, max-age=31536000, immutable'},
  '/pwa/offline-v1.html':{body:offline,type:'text/html; charset=utf-8',cache:'public, max-age=31536000, immutable'}
 };
 const head='<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" type="image/svg+xml" sizes="any" href="/pwa/spark-icon-v1.svg"><link rel="icon" type="image/png" sizes="32x32" href="/pwa/icon-32-v1.png"><link rel="alternate icon" href="/pwa/favicon-v1.ico"><link rel="apple-touch-icon" sizes="180x180" href="/pwa/apple-touch-icon-v1.png"><link rel="stylesheet" href="/pwa/install-v1.css"><script type="module" src="/pwa/install-v1.mjs"></script>';
 const panel='<aside class="ss-pwa-install" data-ss-pwa-install aria-label="Install Spark Sprint app"><img src="/pwa/icon-192-v1.png" width="44" height="44" alt=""><div class="ss-pwa-main"><h2>Install Spark Sprint</h2><p>Open Business Growth &amp; Automation Solutions directly from your home screen.</p></div><button type="button" data-pwa-install hidden>Install app</button><details><summary>How to install</summary><p>Open this site in your browser. On Android or desktop Chrome or Edge, choose Install app or Add to Home screen from the browser menu. On iPhone or iPad in Safari, tap Share, then Add to Home Screen. The option depends on your browser.</p><p>Chat and contact forms require a connection and are not stored for offline use.</p></details><p data-pwa-status role="status"></p></aside>';
 function policyForPwa(policy){
  const directives=policy.split(';').map(v=>v.trim()).filter(Boolean);
  let worker=false;
  for(let i=0;i<directives.length;i++){
   const [name,...values]=directives[i].split(/\s+/);
   if(name==='worker-src')worker=true;
   if(['script-src','worker-src'].includes(name)&&values.length===1&&values[0]==="'none'")directives[i]=name+" 'self'";
   else if(['script-src','worker-src','style-src'].includes(name)&&!values.includes("'self'"))return null;
  }
  if(!worker)directives.push("worker-src 'self'");
  return directives.join('; ');
 }
 function respondAsset(request,path,item,binary){
  const headers={'content-type':item.type,'cache-control':item.cache||'public, max-age=31536000, immutable','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow','referrer-policy':'no-referrer','x-frame-options':'DENY'};
  if(path==='/sw.js')headers['service-worker-allowed']='/';
  if(path==='/pwa/offline-v1.html')headers['content-security-policy']="default-src 'self'; script-src 'none'; style-src 'self'; img-src 'self'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";
  if(binary)headers['content-length']=String(item.bytes);
  const body=request.method==='HEAD'?null:binary?Uint8Array.from(atob(item.body),x=>x.charCodeAt(0)):item.body;
  return new Response(body,{headers});
 }
 return {async fetch(request,env,ctx){
  const url=new URL(request.url),path=url.pathname;
  const isPwa=path==='/manifest.webmanifest'||path==='/sw.js'||path.startsWith('/pwa/');
  if(isPwa){
   // Canonical website only. No previews, cross-host assets, queries or unknown proxy fallback.
   if(url.origin!==origin||url.search||(!has(assets,path)&&!has(textAssets,path)))return new Response('',{status:404,headers:{'cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
   if(!['GET','HEAD'].includes(request.method))return new Response('',{status:405,headers:{allow:'GET, HEAD','cache-control':'no-store'}});
   return respondAsset(request,path,has(textAssets,path)?textAssets[path]:assets[path],!has(textAssets,path));
  }
  const response=await base.fetch(request,env,ctx);
  if(url.origin!==origin||request.method!=='GET'||response.status!==200||!routes.has(path)||/^\/(?:offers|my-account)(?:\/|$)/.test(path)||/^\/api\//.test(path)||!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||'')||/noindex/i.test(response.headers.get('x-robots-tag')||''))return response;
  let html=await response.clone().text();
  if(/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)||!html.includes('<link rel="canonical" href="'+origin+path+'">')||!html.includes('</head>')||!html.includes('</body>')||html.includes('data-ss-pwa-install'))return response;
  const headers=new Headers(response.headers),csp=headers.get('content-security-policy');
  if(csp){const policy=policyForPwa(csp);if(!policy)return response;headers.set('content-security-policy',policy)}
  let incompatible=false;
  html=html.replace(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/g,(tag,policy)=>{const p=policyForPwa(policy);if(!p){incompatible=true;return tag}return '<meta http-equiv="Content-Security-Policy" content="'+p+'">'});
  if(incompatible)return response;
  // Replace only icon/manifest discovery tags; preserve all canonical/SEO/social metadata.
  html=html.replace(/<link\b[^>]*\brel=(["'])(?:icon|shortcut icon|alternate icon|apple-touch-icon|manifest)\1[^>]*>\s*/gi,'');
  const theme=/<meta\b[^>]*\bname=["']theme-color["']/i.test(html)?'':'<meta name="theme-color" content="#1d2c55">';
  html=html.replace('</head>',theme+head+'</head>');
  const footer=html.lastIndexOf('<footer');html=footer>=0?html.slice(0,footer)+panel+html.slice(footer):html.replace('</body>',panel+'</body>');
  for(const key of ['content-length','content-encoding','etag','last-modified'])headers.delete(key);
  if(!/private|no-store/i.test(headers.get('cache-control')||''))headers.set('cache-control','public, max-age=0, must-revalidate');
  return new Response(html,{status:response.status,statusText:response.statusText,headers});
 }};
}
