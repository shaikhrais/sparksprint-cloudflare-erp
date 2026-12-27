import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}});
const worker=(await import('../dist/worker.mjs')).default;
const root='https://sparksprint.ca', preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const asset='/assets/ss-website-spacing-v1.css', tag='<link rel="stylesheet" href="'+asset+'">';
const req=(p,method='GET',host=root)=>worker.fetch(new Request(host+p,{method}),{},{});
test('all 39 reviewed canonical pages include the spacing sheet once and remain canonical/indexable',async()=>{
 const sitemap=await(await req('/sitemap-public.xml')).text();
 const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,39);assert.equal(new Set(urls).size,39);
 for(const url of urls){
  const res=await req(new URL(url).pathname); const html=await res.text();
  assert.equal(res.status,200,url);assert.equal(html.split(tag).length-1,1,url);
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url);
  assert.doesNotMatch(res.headers.get('x-robots-tag')||'',/noindex/i,url);
 }
});
test('stylesheet is first-party, versioned, noindex, and HEAD is bodyless',async()=>{
 const r=await req(asset); assert.equal(r.status,200);
 assert.match(r.headers.get('content-type'),/^text\/css/);
 assert.match(r.headers.get('cache-control'),/immutable/);
 assert.equal(r.headers.get('x-content-type-options'),'nosniff');
 assert.match(r.headers.get('x-robots-tag'),/noindex/);
 assert.equal(await r.text(),readFileSync(new URL('../src/website-spacing.css',import.meta.url),'utf8'));
 const h=await req(asset,'HEAD');assert.equal(h.status,200);assert.equal(await h.text(),'');
});
test('preview layout loads without removing noindex',async()=>{
 const r=await req('/','GET',preview);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.ok((await r.text()).includes(tag));
 assert.equal((await req(asset,'GET',preview)).status,200);
});
test('private, API, foreign host and non-GET paths are not injected',async()=>{
 for(const p of ['/my-account/','/api/unknown','/unknown-private-test/','/offers/']){
  const r=await req(p);assert.ok(!(await r.text()).includes(tag),p);
 }
 assert.equal((await req(asset,'GET','https://unrelated.example')).status,404);
 assert.equal((await req(asset,'POST')).status,404);
 assert.equal((await req(asset+'?unexpected=1')).status,404);
 assert.equal(await(await req('/','HEAD')).text(),'');
});
test('hero overflow and mobile cards use scoped, adaptive layout rules',()=>{
 const css=readFileSync(new URL('../src/website-spacing.css',import.meta.url),'utf8');
 assert.match(css,/elementor-element-7019e30c\s*\{\s*min-height: 0 !important/);
 assert.match(css,/elementor-element-3bb6a340 img\s*\{[\s\S]*?height: auto !important/);
 assert.match(css,/repeat\(3, minmax\(0, 1fr\)\)/);
 assert.match(css,/@media \(max-width: 1024px\)[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
 assert.match(css,/@media \(max-width: 767px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\);/);
 assert.doesNotMatch(css,/ss-michael|ss-privacy|ss-consultation|@keyframes/);
});
