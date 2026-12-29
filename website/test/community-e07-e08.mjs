import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:w}=await import('../dist/worker.mjs');
const root='https://sparksprint.ca',preview='https://sparksprint-public-website.itpro-mohammed.workers.dev';
const paths=['/community-06-customer-membership-benefits-for-local-shops/','/community-07-customer-advocacy-for-small-businesses/','/community-08-small-business-referral-program-design/','/community-09-re-engage-inactive-customers-respectfully/'];
const get=(p,origin=root,method='GET')=>w.fetch(new Request(origin+p,{method}),{},{});
for(const [n,p] of [[7,paths[1]],[8,paths[2]]]){
 test('E'+n+' complete public article, truthful release date, canonical, metadata, original title, no private notes',async()=>{
  const r=await get(p),h=await r.text();
  assert.equal(r.status,200);assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex/);
  assert.equal((h.match(/<h1\b/g)||[]).length,1);
  assert.equal(h.split('<link rel="canonical" href="'+root+p+'">').length,2);
  assert.equal((h.match(/<meta name="description"/g)||[]).length,1);
  assert.match(h,/Published <time datetime="2026-12-29">December 29, 2026<\/time>/);
  const graph=[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const x=JSON.parse(m[1]);return x['@graph']||[x]});
  const items=graph.filter(x=>x['@type']==='BlogPosting');assert.equal(items.length,1);assert.equal(items[0].url,root+p);assert.equal(items[0].datePublished,'2026-12-29');assert.equal(items[0].dateModified,'2026-12-29');
  assert.doesNotMatch(h,/Private editorial|Private release-ready|SSM-COMMUNITY-E0[78]-WEB-R|\$99\/month|Platinum services/i);
  assert.match(h,/fictional|illustrative/i);assert.match(h,n===7?/advocacy permission register/:/referral verification decision/);
  const main=h.match(/<main\b[\s\S]*?<\/main>/)[0];assert.ok(main.replace(/<[^>]+>/g,' ').split(/\s+/).length>1000);
  const img=main.match(/<figure><img src="([^"]+)"/)[1];assert.equal((await get(img)).status,200);assert.match(h,/Illustrative editorial image reused/);
  assert.match(main,/book-a-marketing-consultation/);assert.match(main,/class="table-wrap" tabindex="0" role="region"/);
  const toc=main.match(/<nav class="toc"[\s\S]*?<\/nav>/)[0];for(const m of toc.matchAll(/href="#([^"]+)"/g))assert.equal(main.split('id="'+m[1]+'"').length,2);
  for(const m of main.matchAll(/href="(\/[^"#?]*)"/g))assert.equal((await get(m[1])).status,200,m[1]);
 });
 test('E'+n+' preview remains noindex and HEAD empty; canonical on alternate host',async()=>{
  const r=await get(p,preview);assert.equal(r.status,200);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(await(await get(p,root,'HEAD')).text(),'');
  // Existing public worker serves HTML on other hosts; preserve canonical without changing routing.
  const alternate=await get(p,'https://unrelated.example');assert.equal(alternate.status,200);assert.ok((await alternate.text()).includes('<link rel="canonical" href="'+root+p+'">'));
 });
}
test('all twelve episodes in numeric order, every restored link unique and neighbours linked',async()=>{
 const listing=await(await get('/category/beyond-news/')).text();
 const cards=[...listing.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
 assert.equal(cards.length,21);assert.deepEqual(cards.map(c=>Number((c.match(/Episode\s+(\d+)/)||[])[1])).filter(Number.isFinite),[1,2,3,4,5,6,7,8,9,10,11,12]);
 const xml=await(await get('/sitemap-public.xml')).text();
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);assert.equal(urls.length,42);assert.equal(new Set(urls).size,42);
 for(const p of paths.slice(1,3)){assert.equal(cards.filter(c=>c.includes(p)).length,1);assert.equal(urls.filter(u=>u===root+p).length,1);assert.ok(xml.includes('<loc>'+root+p+'</loc><lastmod>2026-12-29</lastmod>'));}
 assert.ok(xml.includes('<loc>'+root+'/category/beyond-news/</loc><lastmod>2026-12-29</lastmod>'));
 for(const [i,j] of [[0,1],[1,0],[1,2],[2,1],[2,3],[3,2]])assert.ok((await(await get(paths[i])).text()).includes('href="'+paths[j]+'"'));
 assert.match(await(await get('/')).text(),/ss-analytics-consent-v2\.js/);
});
