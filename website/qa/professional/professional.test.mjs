import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {withProfessionalWebsite} from '../../src/professional-wrapper.mjs';
let remote=0;
globalThis.fetch=async()=>{remote++;return new Response('synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}})};
const baseline=(await import('../../dist/worker.mjs')).default;
const candidate=(await import('../../dist/worker-professional.mjs')).default;
const origin='https://sparksprint.ca',preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const asset='/assets/ss-professional-website-v1.css',tag='<link rel="stylesheet" href="'+asset+'">';
const env={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:true})}};
const req=(w,p,method='GET',host=origin)=>w.fetch(new Request(host+p,{method}),env,{});
const hash=x=>createHash('sha256').update(x).digest('hex');
test('candidate exact digest, reviewed baseline unchanged, existing 3 MiB size budget',()=>{
 const old=readFileSync(new URL('../../dist/worker.mjs',import.meta.url)),current=readFileSync(new URL('../../dist/worker-professional.mjs',import.meta.url));
 const manifest=JSON.parse(readFileSync(new URL('../../release-manifest.json',import.meta.url)));
 const build=JSON.parse(readFileSync(new URL('../../dist/professional-build.json',import.meta.url)));
 assert.equal(hash(old),manifest.candidateSha256);assert.equal(hash(current),build.candidateSha256);assert.equal(gzipSync(current).length,build.compressedBytes);assert.ok(build.compressedBytes<=3*1024*1024);
});
test('all canonical public URLs are intact; homepage is distinctly redesigned',async()=>{
 const sitemap=await(await req(candidate,'/sitemap-public.xml')).text();
 assert.equal(sitemap,await(await req(baseline,'/sitemap-public.xml')).text());
 const urls=[...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,43);
 for(const url of urls){
  const p=new URL(url).pathname,r=await req(candidate,p),h=await r.text();
  assert.equal(r.status,200,url);
  assert.ok(h.includes('<link rel="canonical" href="'+url+'">'),url);
  assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex/i,url);
  assert.equal(h.split(tag).length-1,1,url);
  const old=await(await req(baseline,p)).text();
  if(p!=='/')assert.equal(h.replace(tag,'').replace('Need help with your project? Please ','Some features are under construction. For any enquiries, please '),old,url);
 }
});
test('homepage maintains approved anchors, pricing and existing customer-facing scripts',async()=>{
 const old=await(await req(baseline,'/')).text();
 const r=await req(candidate,'/'),h=await r.text(),main=x=>x.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
 const fresh=main(h);
 assert.match(fresh,/AI that <span>works for your business/);
 assert.match(fresh,/ILLUSTRATIVE DEMO/);
 assert.match(fresh,/Not a live call/);
 assert.match(fresh,/Clinics &amp; healthcare|Clinics & healthcare/);
 assert.match(fresh,/Retail &amp; local shops|Retail & local shops/);
 assert.match(fresh,/Traces|Trades &amp; home services|Trades & home services/);
 assert.match(fresh,/Professional services/);
 assert.equal((fresh.match(/<h1\b/g)||[]).length,1);
 assert.doesNotMatch(fresh,/Go Beyond Your Wildest Dreams|The Sky's The Limit|🚀|🌐|<form\b|<script\b/);
 for(const n of ['499.99','999.99','1999.99'])assert.ok(fresh.includes(n));
 const oldLinks=new Set([...main(old).matchAll(/href="([^"]+)"/g)].map(x=>x[1]));
 for(const href of oldLinks)if(href!=='#about')assert.ok(fresh.includes('href="'+href+'"'),href);
 assert.ok(fresh.includes('id="about"'));
 assert.match(fresh,/href="\/book-a-marketing-consultation\/" data-ss-consultation aria-haspopup="dialog" aria-controls="ss-consultation-dialog"/);
 // Every existing script, consent/dialog and PWA surface outside the changed main is preserved.
 const normalize=x=>x.replace(main(x),'MAIN').replace(tag,'')
  .replace('Need help with your project? Please ','Some features are under construction. For any enquiries, please ')
  .replace(/<title>[\s\S]*?<\/title>/,'TITLE').replace(/<meta name="description" content="[^"]*">/,'DESCRIPTION');
 assert.equal(normalize(h),normalize(old));
 assert.equal(r.headers.get('cache-control'),'private, no-store');
 assert.match(h,/id="ss-michael-dialog"/);assert.match(h,/id="ss-consultation-dialog"/);assert.match(h,/ss-analytics-consent-v2\.js/);
});
test('private API and mounted campaign are untouched; preview remains noindex; new CSS serves GET/HEAD only',async()=>{
 for(const path of ['/my-account/','/offers/','/api/unknown','/not-existing/','/pwa/service-worker-v1.js','/api/michael/chat']){
  const before=await req(baseline,path),after=await req(candidate,path);
  assert.equal(after.status,before.status,path);if(path==='/api/michael/chat'){const a=await after.json(),b=await before.json();assert.equal(a.ok,b.ok);assert.equal(a.error,b.error);assert.match(a.requestId,/^[a-f0-9-]{36}$/);}else assert.equal(await after.text(),await before.text(),path);
 }
 assert.equal((await req(candidate,'/','HEAD')).status,200);
 assert.equal(await(await req(candidate,'/','HEAD')).text(),'');
 let r=await req(candidate,'/','GET',preview);assert.match(r.headers.get('x-robots-tag'),/noindex/);assert.match(await r.text(),/ss-professional-website-v1/);
 r=await req(candidate,asset);assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^text\/css/);
 const css=await r.text();assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/backdrop-filter:blur/);assert.doesNotMatch(css,/@import|url\(/);
 assert.equal((await req(candidate,asset,'HEAD')).status,200);assert.equal(await(await req(candidate,asset,'HEAD')).text(),'');
 assert.equal((await req(candidate,asset,'POST')).status,404);assert.equal((await req(candidate,asset+'?x=1')).status,404);assert.equal((await req(candidate,asset,'GET','https://foreign.invalid')).status,404);
});
test('unexpected or noncanonical home fails closed instead of overwriting new content',async()=>{
 for(const html of ['<html><head><link rel="canonical" href="https://sparksprint.ca/"></head><body class="public-home"><main>new page</main></body></html>','<html><head><link rel="canonical" href="https://sparksprint.ca/"></head><body class="public-home"><main><form>unexpected</form>elementor-element-7019e30c Online Presence Boost Total Digital Takeover</main></body></html>']){
  const w=withProfessionalWebsite({fetch:async()=>new Response(html,{headers:{'content-type':'text/html','etag':'unchanged'}})},{home:'do not use',stylesheet:'',publicPaths:['/']});
  const r=await req(w,'/');assert.equal(await r.text(),html);assert.equal(r.headers.get('etag'),'unchanged');
 }
});
