import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'X-Robots-Tag':'noindex'}});
const {default:w}=await import('../dist/worker.mjs');
const root='https://sparksprint.ca', ep='/community-12-measure-customer-loyalty-small-business/', cover='/assets/blog/community-11-automation-1200.webp';
const get=(p,host=root,method='GET')=>w.fetch(new Request(host+p,{method}),{},{});
const r=await get(ep), h=await r.text();
test('E12 distinct canonical, exact metadata, public-only content and no bogus metrics',()=>{
 assert.equal(r.status,200);assert.equal((h.match(/<h1\b/g)||[]).length,1);
 assert.ok(h.includes('<title>Measure Customer Loyalty in a Small Business | Spark Sprint</title>'));
 assert.ok(h.includes('<link rel="canonical" href="'+root+ep+'">'));
 assert.match(h,/24 ÷ 80 = 30%/);assert.match(h,/12 ÷ 50 = 24%/);
 assert.match(h,/does not prove CAD \$60 of incremental profit/);
 assert.match(h,/Unknown is not zero/);assert.match(h,/fictional/);
 assert.doesNotMatch(h,/Private release|SSM-COMMUNITY-E12|\$99\/month|Platinum services/);
 assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex/);
});
test('E12 accessible table, configuration, verified internal links and CTA',async()=>{
 const toc=h.match(/<nav class="toc"[\s\S]*?<\/nav>/)[0];
 const ids=[...toc.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,6);
 for(const id of ids)assert.ok(h.includes('id="'+id+'"'));
 assert.equal((h.match(/class="table-wrap" tabindex="0" role="region"/g)||[]).length,2);
 assert.match(h,/denominator is known and positive/);
 const main=h.match(/<main\b[\s\S]*?<\/main>/)[0];
 for(const m of main.matchAll(/href="(\/[^"#?]*)"/g))assert.equal((await get(m[1])).status,200,m[1]);
 assert.match(main,/book-a-marketing-consultation/);
});
test('E12 dates, first-party share image and preview noindex',async()=>{
 const schemas=[...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const s=JSON.parse(m[1]);return s['@graph']||[s]});
 const article=schemas.find(x=>x['@type']==='BlogPosting');
 assert.equal(article.datePublished,'2026-12-28');assert.equal(article.dateModified,'2026-12-28');
 assert.equal(article.url,root+ep);assert.equal(article.image.url,root+cover);
 assert.match(h,/Illustrative editorial image reused from Episode 11/);
 const img=await get(cover);assert.equal(img.status,200);assert.match(img.headers.get('content-type'),/image\/webp/);
 assert.equal((await get(ep,'https://sparksprint-public-website.itpro-mohammed.workers.dev')).headers.get('x-robots-tag'),'noindex, nofollow');
 assert.equal(await(await get(ep,root,'HEAD')).text(),'');
});
test('E12 exactly one archive card and sitemap URL; prior 18 refreshes not lost',async()=>{
 const s=await(await get('/sitemap-public.xml')).text();
 assert.equal((s.match(/<loc>/g)||[]).length,42);assert.equal(s.split('<loc>'+root+ep+'</loc>').length-1,1);
 for(const p of ['/community-07-customer-advocacy-for-small-businesses/','/community-08-small-business-referral-program-design/'])assert.equal(s.split('<loc>https://sparksprint.ca'+p+'</loc>').length-1,1);
 const a=await(await get('/category/beyond-news/')).text();
 const cards=[...a.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
 assert.equal(cards.length,21);assert.equal(cards.filter(c=>c.includes(ep)).length,1);
 assert.match(await(await get('/')).text(),/ss-analytics-consent-v2\.js/);
});
