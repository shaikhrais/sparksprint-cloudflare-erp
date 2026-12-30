import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.fetch=async()=>new Response('synthetic offline origin',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:w}=await import('../dist/worker.mjs');
const rows=JSON.parse(readFileSync(new URL('../engagement-refresh.json',import.meta.url)));
const root='https://sparksprint.ca', preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const req=(path,host=root,method='GET')=>w.fetch(new Request(host+path,{method}),{},{});
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
for(const r of rows)test(r.id+' unique canonical, accurate metadata, useful action configuration and asset',async()=>{
 const response=await req(r.path), html=await response.text();
 assert.equal(response.status,200);assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag')||''));
 assert.equal((html.match(/<h1\b/g)||[]).length,1);assert.ok(html.includes('<link rel="canonical" href="'+root+r.path+'">'));
 assert.ok(html.includes('<title>'+esc(r.title)+' | Spark Sprint</title>'));
 assert.equal((html.match(/<meta name="description"/g)||[]).length,1);
 assert.ok(html.includes('<meta name="description" content="'+esc(r.description)+'">'));
 assert.ok(html.includes('property="og:description" content="'+esc(r.description)+'"'));
 assert.ok(html.includes('name="twitter:description" content="'+esc(r.description)+'"'));
 assert.equal((html.match(/id="ss-practical-configuration"/g)||[]).length,1);
 assert.match(html,/href="#ss-practical-configuration"/);assert.ok(html.includes(esc(r.hook)));assert.ok(html.includes(r.body));
 assert.doesNotMatch(html,/private editorial|proposed platinum|SSM-COMMUNITY-E11-WEB-R2/i);
 const main=html.match(/<main\b[\s\S]*?<\/main>/)[0];
 assert.equal((main.match(/<figure\b/g)||[]).length,1);assert.match(main,/book-a-marketing-consultation/);
 const blocks=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const x=JSON.parse(m[1]);return x['@graph']||[x]});
 const article=blocks.filter(x=>x['@type']==='BlogPosting');
 assert.equal(article.length,1);assert.equal(article[0].dateModified,'2026-12-30');assert.equal(article[0].description,r.description);
 if(r.id.startsWith('E'))assert.equal(article[0].datePublished,'2026-12-'+(16+Number(r.id.slice(1))));
 for(const m of r.body.matchAll(/href=['"](\/[^'"]+)['"]/g))assert.equal((await req(m[1])).status,200,m[1]);
 const asset=await req(r.archiveImage);assert.equal(asset.status,200);assert.match(asset.headers.get('content-type'),/^image\//);
 assert.ok((await(await req(r.path+'?utm_source=qa')).text()).includes('id="ss-practical-configuration"'));
 const pr=await req(r.path,preview);assert.equal(pr.headers.get('x-robots-tag'),'noindex, nofollow');
 assert.ok((await pr.text()).includes('id="ss-practical-configuration"'));
});
test('all 18 revised cards and 42 unique canonical sitemap paths kept, E12 once, E07/E08 once',async()=>{
 const archive=await(await req('/category/beyond-news/')).text(), sitemap=await(await req('/sitemap-public.xml')).text();
 const locs=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(locs.length,42);assert.equal(new Set(locs).size,42);
 for(const r of rows){assert.ok(locs.includes(root+r.path));assert.ok(archive.includes(esc(r.title)));assert.ok(sitemap.includes('<loc>'+root+r.path+'</loc><lastmod>2026-12-30</lastmod>'));}
 for(const p of ['/community-07-customer-advocacy-for-small-businesses/','/community-08-small-business-referral-program-design/'])assert.equal(sitemap.split('<loc>https://sparksprint.ca'+p+'</loc>').length-1,1);assert.equal(locs.filter(x=>x.endsWith('/community-12-measure-customer-loyalty-small-business/')).length,1);
});
test('no private, API, campaign, homepage, non-GET or unknown host receives editorial content',async()=>{
 for(const p of ['/','/seo/','/offers/','/admin/','/api/private','/unknown-private-test/'])assert.doesNotMatch(await(await req(p)).text(),/ss-practical-configuration/);
 assert.equal(await(await req(rows[0].path,root,'HEAD')).text(),'');
 assert.doesNotMatch(await(await req(rows[0].path,'https://unrelated.example')).text(),/ss-practical-configuration/);
 assert.match(await(await req('/')).text(),/ss-analytics-consent-v2\.js/);
});
