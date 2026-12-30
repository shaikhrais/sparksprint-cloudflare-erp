import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}});
const original=readFileSync(new URL('../dist/worker.mjs',import.meta.url));
const receipt=execFileSync(process.execPath,[new URL('../growth-candidate.mjs',import.meta.url).pathname],{encoding:'utf8'});
const {default:base}=await import('../dist/worker-before-growth.mjs');
const {default:w}=await import('../dist/growth-qa-candidate.mjs');
const g=JSON.parse(readFileSync(new URL('../community-growth-e01.json',import.meta.url)));
const root='https://sparksprint.ca',preview='https://sparksprint-public-website.itpro-mohammed.workers.dev',previous='/community-12-measure-customer-loyalty-small-business/';
const path=g.path,archive='/category/beyond-news/',sitemap='/sitemap-public.xml';
const get=(worker,p,host=root,method='GET')=>worker.fetch(new Request(host+p,{method}),{},{});
const schema=h=>[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>JSON.parse(m[1])['@graph']||[]);
test('QA generator leaves approved upload unchanged; strict compressed budget',()=>{
 assert.match(receipt,/QA ONLY/);assert.deepEqual(readFileSync(new URL('../dist/worker.mjs',import.meta.url)),original);
 assert.deepEqual(readFileSync(new URL('../dist/worker.js',import.meta.url)),original);
 const candidate=readFileSync(new URL('../dist/growth-qa-candidate.mjs',import.meta.url));
 assert.ok(gzipSync(candidate).length<=3*1024*1024);
 assert.deepEqual(candidate,original);
 assert.ok(receipt.includes(createHash('sha256').update(candidate).digest('hex')));
});
test('new public canonical only, one H1, factual metadata and publication date',async()=>{
 assert.equal((await get(base,path)).status,404);
 const r=await get(w,path),h=await r.text();assert.equal(r.status,200);
 assert.equal(h.split('<link rel="canonical" href="'+root+path+'">').length,2);
 assert.equal((h.match(/<h1\b/g)||[]).length,1);assert.ok(h.includes('<title>'+g.title+'</title>'));assert.ok(h.includes('name="description" content="'+g.description+'"'));
 assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex/i);assert.doesNotMatch(h,/PRIVATE EDITORIAL DRAFT|Private release notes|Platinum services|SSM-GROWTH-E01/);
 const posts=schema(h).filter(x=>x['@type']==='BlogPosting');assert.equal(posts.length,1);assert.equal(posts[0].url,root+path);assert.equal(posts[0].datePublished,g.date);assert.equal(posts[0].dateModified,g.date);
 assert.ok(h.includes('property="og:url" content="'+root+path+'"'));assert.ok(h.includes('property="article:published_time" content="'+g.date+'"'));
 assert.ok(h.includes('Illustrative editorial image reused'));assert.equal((await get(w,g.cover)).status,200);
});
test('actual heading TOC, worksheet, learning outcome, CTA and internal links pass',async()=>{
 const h=await(await get(w,path)).text(),main=h.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0],toc=main.match(/<nav class="toc"[^>]*>[\s\S]*?<\/nav>/)[0];
 const links=[...toc.matchAll(/href="#([^"]+)"/g)].map(x=>x[1]),heads=[...main.replace(toc,'').matchAll(/<h2[^>]+id="([^"]+)"/g)].map(x=>x[1]);
 assert.deepEqual(links,heads);assert.equal(links.length,7);assert.equal(new Set(links).size,7);assert.ok(main.indexOf(toc)<main.indexOf('<figure'));
 assert.equal((main.match(/class="table-wrap"/g)||[]).length,2);assert.equal((main.match(/<th scope="col">/g)||[]).length,4);
 for(const l of ['Learning outcome','Illustrative scenario','Try it yourself','Check your answer'])assert.ok(main.includes(l));
 assert.ok(main.includes('fictional bakery'));assert.ok(main.includes('book-a-marketing-consultation'));
 for(const a of main.matchAll(/href="(\/[^"#?]*)"/g))assert.equal((await get(w,a[1])).status,200,a[1]);
 assert.ok(h.includes('/assets/ss-blog-education-v1.css'));
});
test('archive contains exactly 22 guides, new card follows Episode 12, and sitemap exactly 43 unique canonical entries',async()=>{
 const h=await(await get(w,archive)).text(),cards=[...h.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
 assert.equal(cards.length,22);assert.equal(cards.filter(c=>c.includes(path)).length,1);
 const i=cards.findIndex(c=>c.includes(path));assert.ok(cards[i-1].includes(previous));
 assert.deepEqual(cards.map(c=>Number((c.match(/Episode\s+(\d+)/)||[])[1])).filter(Number.isFinite),[1,2,3,4,5,6,7,8,9,10,11,12]);
 const xml=await(await get(w,sitemap)).text(),urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);assert.equal(urls.length,43);assert.equal(new Set(urls).size,43);assert.equal(urls.filter(x=>x===root+path).length,1);
 assert.match(await(await get(w,previous)).text(),/Next: Turn customer questions into useful content/);
});
test('all 42 existing canonical paths and extra routes remain byte-identical except intended archive, sitemap and neighbour',async()=>{
 const xml=await(await get(base,sitemap)).text();const paths=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>new URL(x[1]).pathname);
 assert.equal(paths.length,42);
 for(const host of [root,preview])for(const p of [...paths,'/offers/assets/sitemap.xml','/my-account/','/api/private','/unknown-qa-route/','/assets/ss-blog-education-v1.css']){
  const a=await get(base,p,host),b=await get(w,p,host);assert.equal(a.status,b.status,p);
  assert.deepEqual(Object.fromEntries(a.headers),Object.fromEntries(b.headers),p);
  if(![archive,sitemap,previous].includes(p))assert.equal(await a.text(),await b.text(),p);
 }
});
test('new preview noindex and HEAD, unrelated hosts and POST unaffected',async()=>{
 const p=await get(w,path,preview);assert.equal(p.status,200);assert.equal(p.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.match(await p.text(),/Apply what you learned/);
 const head=await get(w,path,root,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
 for(const [host,method] of [['https://unrelated.example','GET'],[root,'POST']]){
  const a=await get(base,path,host,method),b=await get(w,path,host,method);
  assert.equal(a.status,b.status);assert.equal(await a.text(),await b.text());
 }
});

test('only explicit new article aliases redirect with query preserved',async()=>{
 for(const alias of [path.slice(0,-1),path+'index.html'])for(const host of [root,preview]){
  const r=await get(w,alias+'?source=qa',host);assert.equal(r.status,301);assert.equal(r.headers.get('location'),host+path+'?source=qa');
  if(host===preview)assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
 }
});
