import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
globalThis.fetch=async()=>new Response('synthetic private/origin response',{status:404});
const {default:worker}=await import('../dist/worker.mjs');
const get=(p,method='GET')=>worker.fetch(new Request('https://sparksprint.ca'+p,{method}),{},{});
test('identical self-hosted gold mark across all public sitemap pages, not private pages or forms',async()=>{
 const sitemap=await(await get('/sitemap-public.xml')).text();
 const paths=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
 const approved=JSON.parse(readFileSync(new URL('../assets/brand/public-paths.json',import.meta.url),'utf8'));
 const growth=JSON.parse(readFileSync(new URL('../community-growth-e01.json',import.meta.url),'utf8'));
 assert.deepEqual(paths,[...approved,growth.path]);
 for(const path of paths){const res=await get(path);assert.equal(res.status,200);const html=await res.text();assert.equal((html.match(/class="ss-canada-emblem"/g)||[]).length,1,path);assert.match(html,/<img class="ss-canada-emblem" src="\/assets\/brand\/made-in-canada-gold-v1\.webp" alt="Made in Canada"/);assert.match(html,/href="\/assets\/brand\/emblem-v1\.css"/);assert.match(html,/class="brand-assessment" href="\/offers\/">Free Assessment/);assert.match(html,/ss-feature-notice/);}
 const privateResponse=await get('/my-account/');assert.equal(privateResponse.status,404);assert.doesNotMatch(await privateResponse.text(),/ss-canada-emblem/);
});
test('logo binary digest, immutable version, no-sniff and GET/HEAD only',async()=>{
 const asset='/assets/brand/made-in-canada-gold-v1.webp',res=await get(asset);
 assert.equal(res.status,200);assert.equal(res.headers.get('Content-Type'),'image/webp');assert.equal(res.headers.get('X-Content-Type-Options'),'nosniff');assert.match(res.headers.get('Cache-Control'),/immutable/);assert.equal(createHash('sha256').update(new Uint8Array(await res.arrayBuffer())).digest('hex'),'4320f0764eb2c5c9551662af0e38bd54e7b288dcca10255a6d62c4d14b880f1d');
 const head=await get(asset,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.notEqual((await get(asset,'POST')).status,200);
 const css=await get('/assets/brand/emblem-v1.css');assert.match(css.headers.get('Content-Type'),/text\/css/);assert.match(await css.text(),/grid-template-columns:minmax\(0,1fr\) auto auto/);
});
