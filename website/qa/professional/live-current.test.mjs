// Owner-local exact-source runtime comparison. Never commit source or print
// raw bodies; assertions compare public-path status and digests only.
import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {deduplicateWebsiteAssets} from '../../src/professional-asset-dedup.mjs';
const activePath=process.env.SPARK_EXACT_ACTIVE_SOURCE,candidatePath=process.env.SPARK_EXACT_CANDIDATE_SOURCE;
if(!activePath||!candidatePath)throw Error('Supply owner-local SPARK_EXACT_ACTIVE_SOURCE and SPARK_EXACT_CANDIDATE_SOURCE');
const hash=b=>createHash('sha256').update(b).digest('hex');
const origin='https://sparksprint.ca',preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const bytes=readFileSync(activePath),candidateBytes=readFileSync(candidatePath);
const receipt=JSON.parse(readFileSync(candidatePath+'.receipt.json','utf8'));
assert.equal(hash(bytes),'16d191add693202401e54474c00fa1d0514a8d0054a504d8c996cd6ec882a2e3');
assert.equal(hash(candidateBytes),receipt.candidateSha256);
const dedup=deduplicateWebsiteAssets(bytes.toString('utf8'));
const tmp=mkdtempSync(join(dirname(activePath),'dedup-test-'));
const dedupPath=join(tmp,'worker.mjs');writeFileSync(dedupPath,dedup.source,{mode:0o600,flag:'wx'});
after(()=>rmSync(tmp,{recursive:true}));
let fallbackCalls=[];
globalThis.fetch=async(input)=>{
 const u=new URL(typeof input==='string'?input:input.url);fallbackCalls.push(u.origin);
 // No actual network requests from any imported worker.
 return new Response(input?.method==='HEAD'?null:'offline synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}});
};
const active=(await import(pathToFileURL(activePath))).default;
const compact=(await import(pathToFileURL(dedupPath))).default;
const candidate=(await import(pathToFileURL(candidatePath))).default;
const gate={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:true})}};
const req=(w,p,{env=gate,method='GET',host=origin,headers,body}={})=>w.fetch(new Request(host+p,{method,headers,body}),env,{});
const text=async r=>await r.text();
const asset='/assets/ss-professional-website-v1.css',tag='<link rel="stylesheet" href="'+asset+'">';
const industries=['/solutions/clinics/','/solutions/home-services/','/solutions/local-retail/'];
const paths=xml=>[...xml.matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const currentSitemap=await text(await req(active,'/sitemap-public.xml'));
const oldPaths=paths(currentSitemap);
let resources=new Set(['/assets/ss-michael-device-voice-v1.js','/assets/ss-michael-device-voice-v1.css','/assets/ss-michael-chat-v1.mjs','/assets/ss-consultation-popup-v4.mjs','/assets/ss-analytics-consent-v2.js','/manifest.webmanifest','/assets/ss-card-entry-v4.css?v=6']);
const sameBody=async(a,b,p)=>{assert.equal(a.status,b.status,p);assert.equal(hash(Buffer.from(await a.arrayBuffer())),hash(Buffer.from(await b.arrayBuffer())),p)};
const normalize=(h)=>h.replace(tag,'').replace('<link rel="stylesheet" href="/assets/ss-professional-micro-v1.css">','').replace('<script type="module" src="/assets/ss-professional-micro-v1.mjs"></script>','').replace('Need help with your project? Please ','Some features are under construction. For any enquiries, please ');
const compareShell=h=>h.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i,'MAIN').replace(/<title>[\s\S]*?<\/title>/,'TITLE').replace(/<meta name="description" content="[^"]*">/,'DESCRIPTION');
test('recovered source and final candidate receipts exact; lossless dedup and untouched size cap',()=>{
 assert.equal(bytes.length,4966601);assert.equal(receipt.activeVersion,'47176c86-2191-4829-a494-cc84c4426fbc');assert.equal(receipt.activeSha256,hash(bytes));assert.equal(receipt.assetCount,38);
 assert.equal(receipt.candidateGzipBytes,gzipSync(candidateBytes).length);assert.ok(receipt.candidateGzipBytes<=3*1024*1024);
 assert.ok(dedup.source.length<bytes.length);
});
test('lossless compiled assets preserve every original canonical response across gate modes',async()=>{
 assert.equal(oldPaths.length,43);assert.equal(new Set(oldPaths).size,43);
 for(const env of [{},gate])for(const p of oldPaths){
  const a=await req(active,p,{env}),b=await req(compact,p,{env});
  assert.equal(a.status,200,p);await sameBody(a,b,p);
 }
 await sameBody(await req(active,'/sitemap-public.xml'),await req(compact,'/sitemap-public.xml'),'sitemap');
});
test('current professional wrapper preserves all 43 original canonical shells and current device voice',async()=>{
 for(const p of oldPaths){
  const a=await req(active,p),b=await req(candidate,p);const before=await text(a),after=await text(b);
  assert.equal(a.status,200,p);assert.equal(b.status,200,p);
  assert.ok(after.includes('<link rel="canonical" href="'+origin+p+'">'),p);assert.equal(after.split(tag).length-1,1,p);
  assert.doesNotMatch(b.headers.get('x-robots-tag')||'',/noindex/i,p);
  assert.equal(b.headers.get('cache-control'),a.headers.get('cache-control'),p);
  if(p==='/'){
   const main=after.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0]||'';
   assert.match(main,/AI that <span>works for your business/);assert.equal((main.match(/<h1\b/g)||[]).length,1);
   for(const mark of ['ILLUSTRATIVE DEMO','Not a live call','499.99','999.99','1999.99',...industries])assert.ok(main.includes(mark),mark);
   for(const x of [...before.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)[0].matchAll(/href="([^"]+)"/g)].map(m=>m[1]))if(x!=='#about')assert.ok(main.includes('href="'+x+'"'),x);
   assert.equal(hash(compareShell(normalize(after))),hash(compareShell(before)),p);
  }else assert.equal(hash(normalize(after)),hash(before),p);
  for(const [,ref] of before.matchAll(/(?:src|href)="([^"]+)"/g)){
   try {const url=new URL(ref,origin+p);if(url.origin===origin&&(/^\/assets\/|^\/pwa\//.test(url.pathname)||url.pathname==='/manifest.webmanifest'))resources.add(url.pathname+url.search)}catch{}
  }
 }
 const h=await text(await req(candidate,'/'));
 for(const marker of ['ss-michael-dialog','ss-michael-device-voice-v1.js','ss-michael-device-voice-v1.css','ss-analytics-consent-v2.js','ss-consultation-dialog','ss-card-entry-v4.css?v=6','/pwa/install-v1.mjs'])assert.ok(h.includes(marker),marker);
 for(const env of [{},{MICHAEL_CHAT_ENABLED:'true'}])assert.doesNotMatch(await text(await req(candidate,'/',{env})),/id="ss-michael-dialog"/);
});
test('every discovered same-origin asset matches current bytes, including latest Michael and CSS',async()=>{
 for(const path of resources){
  const a=await req(active,path),b=await req(compact,path),c=await req(candidate,path);
  const data=await a.arrayBuffer();const digest=hash(Buffer.from(data));
  assert.equal(b.status,a.status,path);assert.equal(c.status,a.status,path);
  assert.equal(hash(Buffer.from(await b.arrayBuffer())),digest,path);assert.equal(hash(Buffer.from(await c.arrayBuffer())),digest,path);
 }
 assert.ok(resources.size>=20,'substantial asset coverage');
 console.log('Verified existing same-origin asset paths:',resources.size);
});
test('three new real canonical industry routes with privacy and consultation, 46 sitemap entries',async()=>{
 const newSitemap=await text(await req(candidate,'/sitemap-public.xml'));const newPaths=paths(newSitemap);
 assert.deepEqual(newPaths,[...oldPaths,...industries]);assert.equal(new Set(newPaths).size,46);
 for(const p of industries){
  assert.ok(oldPaths.every(x=>x!==p));
  const r=await req(candidate,p),h=await text(r);
  assert.equal(r.status,200,p);assert.ok(h.includes('<link rel="canonical" href="'+origin+p+'">'),p);
  assert.ok(h.includes('<meta property="og:url" content="'+origin+p+'">'),p);
  assert.equal((h.match(/<h1\b/g)||[]).length,1,p);assert.match(h,/Illustrative workflow/);
  assert.match(h,/\/privacy-policy\//);assert.match(h,/href="\/book-a-marketing-consultation\/" data-ss-consultation aria-haspopup="dialog"/);
  assert.match(h,/id="ss-consultation-dialog"/);assert.match(h,/ss-michael-device-voice-v1\.js/);
  assert.equal((await req(candidate,p,{method:'HEAD'})).status,200,p);assert.equal(await text(await req(candidate,p,{method:'HEAD'})),'');
  const alias=await req(candidate,p.slice(0,-1)+'?a=b');assert.equal(alias.status,301);assert.equal(alias.headers.get('location'),origin+p+'?a=b');
  const privatePreview=await req(candidate,p,{host:preview});assert.match(privatePreview.headers.get('x-robots-tag')||'',/noindex/i,p);
  assert.equal((await req(candidate,p,{method:'POST'})).status,(await req(active,p,{method:'POST'})).status);
 }
 assert.equal(await text(await req(candidate,'/sitemap-public.xml',{method:'HEAD'})),'');
 const rootMap=await text(await req(candidate,'/sitemap.xml'));assert.equal(hash(rootMap),hash(await text(await req(active,'/sitemap.xml'))));assert.match(rootMap,/offers\/assets\/sitemap\.xml/);
});
test('unchanged private, campaign, unknown API, PWA, voice gating, HEAD and noncanonical requests',async()=>{
 for(const p of ['/my-account/','/offers/','/offers/website-redesign-hamilton/','/guides/','/api/unknown','/not-a-route/','/manifest.webmanifest','/assets/ss-michael-device-voice-v1.js']){
  await sameBody(await req(active,p),await req(candidate,p),p);
 }
 for(const p of ['/','/clients/','/offers/']){const a=await req(active,p,{method:'HEAD'}),b=await req(candidate,p,{method:'HEAD'});assert.equal(a.status,b.status);assert.equal(await text(b),'')}
 await sameBody(await req(active,'/',{host:'https://unrelated.example'}),await req(candidate,'/',{host:'https://unrelated.example'}),'foreign');
 assert.equal((await req(candidate,asset,{method:'POST'})).status,404);
 assert.equal((await req(candidate,asset+'?unexpected=1')).status,404);
 const css=await text(await req(candidate,asset));assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/backdrop-filter/);
 const port=await text(await req(candidate,'/clients/'));assert.match(port,/prior professional experience and capabilities, not current SparkSprint clients or testimonials/);
});
test('local synthetic Michael request matches existing public answer and gated behavior; no external fetch',async()=>{
 const opts={method:'POST',headers:{'content-type':'application/json','origin':origin,'CF-Connecting-IP':'192.0.2.12'},body:'{"message":"What services does Spark Sprint offer?"}'};
 const a=await req(active,'/api/michael/chat',opts),b=await req(candidate,'/api/michael/chat',opts);
 assert.equal(a.status,b.status);const x=await a.json(),y=await b.json();
 delete x.requestId;delete y.requestId;
 assert.equal(hash(JSON.stringify(x)),hash(JSON.stringify(y)));
 const off=await req(candidate,'/api/michael/chat',{...opts,env:{}});assert.equal(off.status,503);
 // Every fallback was intercepted by our synthetic stub, never a network call.
 assert.ok(fallbackCalls.every(x=>x==='https://sparksprint.pages.dev'||x==='https://sparksprint.ca'),'unexpected original-origin fallback');
});
