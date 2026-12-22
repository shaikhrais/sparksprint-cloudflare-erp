// The public website wrapper is restricted to the 35 verified canonical URLs.
// Existing routing, headers, CSP, analytics consent and form handling remain authoritative.
function withCanadianEmblem(worker, encodedEmblem, stylesheet, publicPaths) {
  const routes = new Set(publicPaths);
  const imagePath = '/assets/brand/made-in-canada-gold-v1.webp';
  const cssPath = '/assets/brand/emblem-v1.css';
  const image = Uint8Array.from(atob(encodedEmblem), c => c.charCodeAt(0));
  const markup = '<img class="ss-canada-emblem" src="'+imagePath+'" alt="Made in Canada" width="62" height="62" decoding="async">';
  return {async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const get = request.method === 'GET', head = request.method === 'HEAD';
    if ((get || head) && (url.pathname === imagePath || url.pathname === cssPath)) {
      const isImage = url.pathname === imagePath;
      const headers = {'Content-Type':isImage?'image/webp':'text/css; charset=utf-8','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
      if(url.hostname.endsWith('.workers.dev')) headers['X-Robots-Tag']='noindex, nofollow';
      return new Response(head?null:isImage?image:stylesheet,{headers});
    }
    const result = await worker.fetch(request, env, ctx);
    if (!get || result.status!==200 || !routes.has(url.pathname) || !/^text\/html(?:;|$)/i.test(result.headers.get('Content-Type')||'')) return result;
    const html = await result.text();
    const marker = /(<header class="brand-header">[\s\S]*?<a class="brand-logo"[^>]*>[\s\S]*?<\/a>)/;
    const updated = html.includes('class="ss-canada-emblem"') || !marker.test(html) ? html : html.replace(marker,'$1'+markup).replace('</head>','<link rel="stylesheet" href="'+cssPath+'"></head>');
    const headers = new Headers(result.headers);
    // The bytes have been rewritten; never retain an old representation validator.
    for(const key of ['Content-Length','Content-Encoding','ETag','Last-Modified']) headers.delete(key);
    return new Response(updated,{status:result.status,statusText:result.statusText,headers});
  }};
}
