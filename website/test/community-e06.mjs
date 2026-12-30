import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404,headers:{'X-Robots-Tag':'noindex'}});
const {default:w}=await import('../dist/worker.mjs');
const ep='/community-06-customer-membership-benefits-for-local-shops/';
const previous='/community-05-small-business-loyalty-program-design/';
const image='/assets/blog/community-06-membership-1200.webp';
const root='https://sparksprint.ca';
const get=(path,method='GET',host=root)=>w.fetch(new Request(host+path,{method}),{},{});
const page=await get(ep), html=await page.text();
test('Episode 6 public HTML, single H1, canonical, metadata and no private notes',()=>{
 assert.equal(page.status,200);
 assert.match(html,/Membership Benefits for Local Shops: Value Beyond Discounts \| Spark Sprint/);
 assert.equal((html.match(/<h1\b/g)||[]).length,1);
 assert.match(html,/<h1>Create member benefits customers really value<\/h1>/);
 assert.equal((html.match(/<link rel="canonical"/g)||[]).length,1);
 assert.ok(html.includes('href="'+root+ep+'"'));
 assert.match(html,/name="description" content="Configure a useful member benefit, estimate staff capacity/);
 assert.doesNotMatch(html,/Private editorial|SSM-COMMUNITY-E06-WEB-R2|Platinum services|\$99\/month/);
 assert.doesNotMatch(page.headers.get('X-Robots-Tag')||'',/noindex/);
});
test('Six TOC destinations resolve and published content includes table, author, date and CTA',()=>{
 const toc=html.match(/<nav class="toc"[^>]*>[\s\S]*?<\/nav>/)[0];
 const targets=[...toc.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
 assert.equal(targets.length,8);
 for(const id of targets) assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(html,/<table>/);assert.match(html,/time datetime="2026-12-22"/);
 assert.match(html,/Spark Sprint Media<\/a> · Published/);assert.match(html,/book-a-marketing-consultation/);
 assert.match(html,/optional|opted-in/);
});
test('Original cover bytes, dimensions, first-party OG and Twitter, valid structured data',async()=>{
 assert.match(html,/width="1200" height="675" alt="Boutique owner showing/);
 assert.ok(html.includes('property="og:image" content="'+root+image+'"'));
 assert.match(html,/name="twitter:card" content="summary_large_image"/);
 const schemas=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const graph=schemas.flatMap(s=>s['@graph']||[s]);
 const article=graph.find(x=>x['@type']==='BlogPosting');
 assert.equal(article.url,root+ep); assert.equal(article.image.url,root+image);
 assert.equal(article.datePublished,'2026-12-22');assert.ok(graph.some(x=>x['@type']==='BreadcrumbList'));
 const res=await get(image);assert.equal(res.status,200);assert.match(res.headers.get('content-type'),/image\/webp/);
 assert.equal(createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex'),'057b87627776f4b91581fe6c1f1bbc99636fcf2a84a834978a9a11326344cac0');
 const head=await get(image,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
});
test('All published new article internal links resolved and Episode 5 reciprocal link works',async()=>{
 const article=html.match(/<main\b[\s\S]*?<\/main>/)[0];
 for(const match of article.matchAll(/href="(\/[^"#?]*)"/g)){
   const r=await get(match[1]);assert.equal(r.status,200,match[1]);
 }
 assert.ok(article.includes('href="'+previous+'"'));
 const old=await (await get(previous)).text();
 assert.ok(old.includes('href="'+ep+'"'));
 const listing=await (await get('/category/beyond-news/')).text();
 const card=[...listing.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]).find(c=>c.includes(ep));
 assert.ok(card&&card.includes(image)&&card.includes('Episode 06'));
});
test('Sitemap membership once, preview noindex, existing made-in-Canada, consent and modal remain',async()=>{
 const sitemap=await(await get('/sitemap-public.xml')).text();
 assert.equal(sitemap.split('<loc>'+root+ep+'</loc>').length-1,1);
 assert.match(html,/ss-canada-emblem/);
 // Earlier E05 is outside the existing consent/tracking allowlist. Do not expand tracking in this editorial-only change.
 assert.doesNotMatch(html,/googletagmanager\.com|ss-analytics-consent-v2\.js/);
 assert.match(await (await get('/')).text(),/ss-analytics-consent-v2\.js/);
 assert.match(html,/ss-consultation/);
 const preview=await get(ep,'GET','https://sparksprint-public-website.itpro-mohammed.workers.dev');
 assert.equal(preview.headers.get('X-Robots-Tag'),'noindex, nofollow');
});
