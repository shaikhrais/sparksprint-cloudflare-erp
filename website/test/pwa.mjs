import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
globalThis.fetch=async()=>new Response('fixture origin blocked',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:worker}=await import('../dist/worker.mjs');
const origin='https://sparksprint.ca',req=(p,opts={},env={},base=origin)=>worker.fetch(new Request(base+p,opts),env,{});
test('installable first-party manifest, exact HD icon sizes and identical upload artifact',async()=>{
 const r=await req('/manifest.webmanifest');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/application\/manifest\+json/);assert.match(r.headers.get('x-robots-tag'),/noindex/);
 const m=await r.json();assert.equal(m.id,'/');assert.equal(m.start_url,'/');assert.equal(m.scope,'/');assert.equal(m.display,'standalone');assert.equal(m.short_name,'Spark Sprint');
 for(const purpose of ['any','maskable'])for(const size of [192,512]){
  const i=m.icons.find(x=>x.sizes===size+'x'+size&&x.purpose===purpose);assert.ok(i);const image=await req(i.src);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');const bytes=Buffer.from(await image.arrayBuffer());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.equal(bytes.readUInt32BE(16),size);assert.equal(bytes.readUInt32BE(20),size);
 }
 const high=readFileSync(new URL('../assets/pwa/icon-1024-v1.png',import.meta.url));assert.equal(high.readUInt32BE(16),1024);assert.equal(high.readUInt32BE(20),1024);
 const apple=Buffer.from(await(await req('/pwa/apple-touch-icon-v1.png')).arrayBuffer());assert.equal(apple.readUInt32BE(16),180);
 const ico=Buffer.from(await(await req('/pwa/favicon-v1.ico')).arrayBuffer());assert.equal(ico.readUInt16LE(2),1);assert.ok(ico.readUInt16LE(4)>=3);
 const release=JSON.parse(readFileSync(new URL('../release-manifest.json',import.meta.url)));const upload=readFileSync(new URL('../dist/worker.js',import.meta.url));assert.equal(createHash('sha256').update(upload).digest('hex'),release.candidateSha256);assert.deepEqual(upload,readFileSync(new URL('../dist/worker.mjs',import.meta.url)));assert.equal(release.pwaBaseCandidateSha256,'368d666740912bf671d803cba8d48286277e4240f065d04b8b6e15577238f772');
});
test('all 36 original canonical pages retain SEO and receive one PWA discovery set; private/campaign unaffected',async()=>{
 const xml=await(await req('/sitemap-public.xml')).text();const urls=[...xml.matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]*)<\/loc>/g)].map(x=>x[1]);assert.equal(urls.length,36);
 for(const u of urls){const r=await req(new URL(u).pathname);assert.equal(r.status,200);const h=await r.text();assert.ok(h.includes('<link rel="canonical" href="'+u+'">'),u);assert.equal((h.match(/rel="manifest"/g)||[]).length,1,u);assert.match(h,/href="\/manifest\.webmanifest"/);assert.match(h,/apple-touch-icon-v1\.png/);assert.match(h,/data-ss-pwa-install/);assert.match(h,/worker-src 'self'/);assert.doesNotMatch(h,/data-ss-michael-launch/)}
 const home=await(await req('/')).text();assert.match(home,/id="ss-consultation-dialog"/);assert.match(home,/ss-analytics-consent-v2\.js/);
 const enabled=await(await req('/',{}, {MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:true})}})).text();assert.match(enabled,/id="ss-michael-dialog"/);assert.match(enabled,/data-ss-pwa-install/);
 assert.doesNotMatch(await(await req('/my-account/')).text(),/data-ss-pwa-install/);
 assert.doesNotMatch(await(await req('/offers/')).text(),/data-ss-pwa-install/);
 assert.doesNotMatch(await(await req('/',{},{},"https://sparksprint-public-website.example.workers.dev")).text(),/data-ss-pwa-install/);
 const alias=await req('/terms-and-conditions/index.html?foo=bar');assert.equal(alias.status,301);assert.equal(alias.headers.get('location'),origin+'/terms-and-conditions/?foo=bar');
});
test('PWA routes are exact, same-origin, safe methods and no private or unknown proxy',async()=>{
 const sw=await req('/sw.js');assert.equal(sw.status,200);assert.equal(sw.headers.get('service-worker-allowed'),'/');assert.equal(sw.headers.get('cache-control'),'no-store');assert.match(await sw.text(),/spark-sprint-pwa-static-v1/);
 assert.equal((await req('/sw.js',{method:'HEAD'})).status,200);
 assert.equal(await(await req('/sw.js',{method:'HEAD'})).text(),'');
 for(const p of ['/sw.js','/manifest.webmanifest','/pwa/icon-192-v1.png']){assert.equal((await req(p,{method:'POST'})).status,405);assert.equal((await req(p+'?foo=bar')).status,404);assert.equal((await req(p,{},{},"https://campaign.sparksprint.ca")).status,404)}
 assert.equal((await req('/pwa/private-record.json')).status,404);assert.equal((await req('/pwa/icon-1024-v1.png')).status,404); // repo-only large asset
 const offline=await req('/pwa/offline-v1.html');assert.match(offline.headers.get('x-robots-tag'),/noindex/);assert.match(await offline.text(),/Chat and contact forms require a connection/);
});
function harness({broken=false}={}){
 const source=readFileSync(new URL('../src/pwa-service-worker.js',import.meta.url),'utf8'),handlers={},storage=new Map(),put=[],calls=[],removed=[],claim=[];
 const buckets=new Map([['unrelated-cache',new Map()],['spark-sprint-pwa-static-old',new Map()]]);
 const caches={open:async n=>{if(!buckets.has(n))buckets.set(n,new Map());const b=buckets.get(n);return {put:async(k,r)=>{b.set(k,r);put.push(k)},match:async k=>b.get(k)}},keys:async()=>[...buckets.keys()],delete:async n=>{removed.push(n);return buckets.delete(n)}};
 let offline=false;
 const fetcher=async(input,init)=>{calls.push({input,init});if(offline)throw Error('offline');const url=typeof input==='string'?input:input.url;let pathname=new URL(url).pathname;const type=pathname.endsWith('.png')?'image/png':pathname.endsWith('.ico')?'image/x-icon':pathname.endsWith('.svg')?'image/svg+xml':pathname.endsWith('.css')?'text/css':'text/html';const r=new Response('fixture response '+pathname,{headers:{'Content-Type':broken?'application/json':type}});Object.defineProperty(r,'url',{value:url});return r};
 const self={location:{origin},clients:{claim:async()=>claim.push(true)},addEventListener:(k,f)=>handlers[k]=f};
 vm.runInNewContext(source,{self,caches,fetch:fetcher,URL,Response,Object,Promise,Error});
 const event=(name,extra={})=>{let result;handlers[name]({...extra,waitUntil:p=>result=p,respondWith:p=>result=p});return result};
 const request=(path,{method='GET',mode='cors',headers={},base=origin}={})=>({url:base+path,method,mode,headers:new Headers(headers)});
 return {event,request,put,calls,removed,claim,offline:()=>offline=true,buckets};
}
test('service worker caches only allowlisted static public assets, never normal HTML or POST/private/API/chat/contact',async()=>{
 const h=harness();await h.event('install');assert.equal(h.put.length,10);
 for(const c of h.calls){assert.equal(c.init.credentials,'omit');assert.equal(c.init.redirect,'error');assert.equal(c.init.method,'GET');assert.ok(c.input.startsWith(origin+'/pwa/'))}
 assert.ok(h.put.every(x=>x.startsWith(origin+'/pwa/')));assert.ok(!h.put.some(x=>/chat-audio|contacts|inquiry|api\//.test(x)));
 await h.event('activate');assert.deepEqual(h.removed,['spark-sprint-pwa-static-old']);assert.equal(h.claim.length,1);
 for(const p of ['/api/michael/chat','/api/public/inquiries','/contact-us/','/book-a-marketing-consultation/','/my-account/','/offers/','/assets/michael-chat-voice/public-clip.mp3','/manifest.webmanifest','/sw.js','/?q=secret','/pwa/icon-192-v1.png?q=secret','/private.html']){
  assert.equal(h.event('fetch',{request:h.request(p,{mode:'navigate'})}),undefined,p);
  assert.equal(h.event('fetch',{request:h.request(p,{method:'POST'})}),undefined,p);
 }
 assert.equal(h.event('fetch',{request:h.request('/pwa/icon-192-v1.png',{headers:{Authorization:'test'}})}),undefined);
 assert.equal(h.event('fetch',{request:h.request('/pwa/icon-192-v1.png',{headers:{Range:'bytes=0-1'}})}),undefined);
 assert.equal(h.event('fetch',{request:h.request('/pwa/icon-192-v1.png',{base:'https://evil.invalid'})}),undefined);
 const hit=await h.event('fetch',{request:h.request('/pwa/icon-192-v1.png')});assert.match(await hit.text(),/icon-192/);
 const root=await h.event('fetch',{request:h.request('/',{mode:'navigate'})});assert.equal(await root.text(),'fixture response /');assert.equal(h.calls.at(-1).init.cache,'no-store');
 assert.equal(h.put.length,10);h.offline();const off=await h.event('fetch',{request:h.request('/',{mode:'navigate'})});assert.match(await off.text(),/offline-v1/);assert.equal(h.put.length,10);
 const broken=harness({broken:true});await assert.rejects(broken.event('install'));assert.equal(broken.put.length,0);
});
