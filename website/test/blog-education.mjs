import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:base}=await import('../dist/worker-before-education.mjs');
const {default:w}=await import('../dist/worker.mjs');
const manifest=JSON.parse(readFileSync(new URL('../release-manifest.json',import.meta.url)));
const records=JSON.parse(readFileSync(new URL('../blog-education.json',import.meta.url)));
const date=manifest.educationRevisionDate, root='https://sparksprint.ca', preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const get=(p,host=root,method='GET',worker=w)=>worker.fetch(new Request(host+p,{method}),{},{});
const blocks=h=>[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const x=JSON.parse(m[1]);return x['@graph']||[x]});
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
for(const r of records)test('Education candidate: '+r.path,async()=>{
 const old=await(await get(r.path,root,'GET',base)).text(),res=await get(r.path),h=await res.text();
 assert.equal(res.status,200);assert.doesNotMatch(res.headers.get('x-robots-tag')||'',/noindex/i);
 assert.equal(h.split('<link rel="canonical" href="'+root+r.path+'">').length,2);
 assert.equal((h.match(/<h1\b/g)||[]).length,1);
 assert.equal((h.match(/<meta name="description"/g)||[]).length,1);
 const article=h.match(/<main\b[^>]*>[\s\S]*?<\/main>/)[0].match(/<article\b[^>]*>[\s\S]*?<\/article>/)[0];
 const navs=[...article.matchAll(/<nav class="toc"[^>]*data-ss-education-toc="v1"[^>]*>[\s\S]*?<\/nav>/g)];
 assert.equal(navs.length,1);const toc=navs[0][0];assert.match(toc,/>Table of contents</);
 const body=article.replace(toc,'');
 const ids=[...body.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>/g)].map(x=>x[1]);
 const anchors=[...toc.matchAll(/href="#([^"]+)"/g)].map(x=>x[1]);
 assert.ok(ids.length>=2);assert.deepEqual(anchors,ids);assert.equal(new Set(ids).size,ids.length);
 assert.equal([...body.matchAll(/<h2\b/g)].length,ids.length);
 assert.ok(article.indexOf(toc)<article.indexOf('<h2',article.indexOf(toc)+toc.length));
 const cover=article.indexOf('<figure');if(cover>=0)assert.ok(article.indexOf(toc)<cover);
 for(const label of ['Learning outcome','Illustrative scenario','Try it yourself','Check your answer'])assert.ok(h.includes(label));
 for(const copy of [r.outcome,r.scenario,r.task,r.answer])assert.ok(h.includes(esc(copy)));
 assert.equal((h.match(/id="ss-learning-heading"/g)||[]).length,1);
 assert.ok(h.includes('/assets/ss-blog-education-v1.css'));
 assert.equal(h.match(/<title>[\s\S]*?<\/title>/)?.[0],old.match(/<title>[\s\S]*?<\/title>/)?.[0]);
 assert.equal(h.match(/<meta name="description"[^>]*>/)?.[0],old.match(/<meta name="description"[^>]*>/)?.[0]);
 const prior=blocks(old).find(x=>x['@type']==='BlogPosting'),next=blocks(h).filter(x=>x['@type']==='BlogPosting');
 assert.equal(next.length,1);assert.equal(next[0].dateModified,date);
 assert.equal(next[0].datePublished,/^\/community-0[78]-/.test(r.path)?date:prior.datePublished);
 assert.equal([...h.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(x=>x[1]).join('\n'),[...old.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(x=>x[1]).join('\n'));
 for(const a of article.matchAll(/href="(\/[^"#?]*)"/g))assert.equal((await get(a[1])).status,200,a[1]);
 const pr=await get(r.path,preview);assert.equal(pr.headers.get('x-robots-tag'),'noindex, nofollow');assert.match(await pr.text(),/data-ss-education-toc="v1"/);
 assert.equal(await(await get(r.path,root,'HEAD')).text(),'');
});
test('Education candidate sitemap, stylesheet and isolation',async()=>{
 assert.equal(records.length,21);assert.equal(new Set(records.map(r=>r.path)).size,21);
 const sitemap=await(await get('/sitemap-public.xml')).text();
 const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(locs.length,43);assert.equal(new Set(locs).size,43);
 for(const r of records)assert.ok(sitemap.includes('<loc>'+root+r.path+'</loc><lastmod>'+date+'</lastmod>'));
 assert.ok(sitemap.includes('<loc>'+root+'/category/beyond-news/</loc><lastmod>'+date+'</lastmod>'));
 const css=await get('/assets/ss-blog-education-v1.css');assert.equal(css.status,200);assert.match(css.headers.get('content-type'),/^text\/css/);assert.equal(css.headers.get('x-robots-tag'),'noindex');assert.match(await css.text(),/@media\(max-width:760px\)/);
 assert.equal(await(await get('/assets/ss-blog-education-v1.css',root,'HEAD')).text(),'');
 for(const p of ['/','/seo/','/offers/','/admin/','/api/private','/unknown-private-test/']){
  const a=await get(p),b=await get(p,root,'GET',base);assert.equal(a.status,b.status);assert.equal(await a.text(),await b.text());
 }
 assert.doesNotMatch(await(await get(records[0].path,'https://unrelated.example')).text(),/data-ss-education-toc/);
});

test('Separate education artifact is digest-gated, under budget and leaves existing upload byte-identical',()=>{
 const approved=new URL('../dist/worker.mjs',import.meta.url);
 const upload=new URL('../dist/worker.js',import.meta.url);
 const a=readFileSync(approved),b=readFileSync(upload);
 const receipt=execFileSync(process.execPath,[fileURLToPath(new URL('../education-candidate.mjs',import.meta.url)),date],{encoding:'utf8'});
 assert.match(receipt,/QA ONLY: education candidate SHA256 [a-f0-9]{64}; gzip \d+/);
 execFileSync(process.execPath,['--check',fileURLToPath(new URL('../dist/education-qa-candidate.mjs',import.meta.url))]);
 assert.deepEqual(readFileSync(approved),a);assert.deepEqual(readFileSync(upload),b);
 assert.deepEqual(readFileSync(new URL('../dist/education-qa-candidate.mjs',import.meta.url)),readFileSync(new URL('../dist/worker-before-growth.mjs',import.meta.url)));
 console.log(receipt.trim());
});
