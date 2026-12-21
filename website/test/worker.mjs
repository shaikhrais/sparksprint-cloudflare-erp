import {readFileSync} from 'node:fs';
import {test} from 'node:test';import assert from 'node:assert/strict';import {makeWebsiteWorker} from '../src/worker.mjs';
const assets={'/':['<html><title>Original full website</title></html>','text/html'],'/web-design/':['website service','text/html'],'/sitemap.xml':['<sitemapindex/>','application/xml']};
test('serves full website separately from campaign while removing preview-only indexing headers',async()=>{
 const w=makeWebsiteWorker(assets,()=>{throw Error('should not use upstream')});
 const r=await w.fetch(new Request('https://sparksprint.ca/'));assert.match(await r.text(),/Original full website/);assert.equal(r.headers.get('X-Robots-Tag'),null);
 assert.equal((await w.fetch(new Request('https://example.workers.dev/'))).headers.get('X-Robots-Tag'),'noindex, nofollow');
});
test('original asset URLs, private pages and unknown routes still reach original Pages hosting',async()=>{
 const seen=[];const w=makeWebsiteWorker(assets,req=>{seen.push(req.url);return new Response('original response',{status:404,headers:{'X-Robots-Tag':'noindex'}})});
 for(const p of ['/assets/logo.png','/my-account/','/not-a-page/']){const r=await w.fetch(new Request('https://sparksprint.ca'+p));assert.equal(r.status,404);assert.equal(r.headers.get('X-Robots-Tag'),'noindex');}
 assert.deepEqual(seen,['https://sparksprint.pages.dev/assets/logo.png','https://sparksprint.pages.dev/my-account/','https://sparksprint.pages.dev/not-a-page/']);
});
test('supports HEAD, preserves query strings and canonicalizes index.html aliases',async()=>{
 const w=makeWebsiteWorker(assets);const r=await w.fetch(new Request('https://sparksprint.ca/',{method:'HEAD'}));assert.equal(await r.text(),'');assert.equal(r.status,200);
 const a=await w.fetch(new Request('https://sparksprint.ca/web-design/index.html?source=x'));assert.equal(a.status,301);assert.equal(a.headers.get('Location'),'https://sparksprint.ca/web-design/?source=x');
});

test('recovered terms source has no stale preview notice and retains public canonical',async()=>{
 const assets=JSON.parse(readFileSync(new URL('../public-assets.json',import.meta.url),'utf8'));
 const worker=makeWebsiteWorker(assets,()=>{throw Error('unexpected origin fetch')});
 const response=await worker.fetch(new Request('https://sparksprint.ca/terms-and-conditions/'));
 const html=await response.text();
 assert.equal(response.status,200);
 assert.match(html,/<h1>Terms And Conditions<\/h1>/);
 assert.match(html,/<section class="wrap section"><div class="migration-copy">/);
 assert.doesNotMatch(html,/Existing WordPress policy reproduced below for reference/);
 assert.match(html,/<link rel="canonical" href="https:\/\/sparksprint\.ca\/terms-and-conditions\/">/);
 assert.match(html,/index,follow/);
 assert.equal(response.headers.get('X-Robots-Tag'),null);
});
test('recovered sitemap serves 30 unique indexable canonical pages and links preserved campaign sitemap',async()=>{
 const assets=JSON.parse(readFileSync(new URL('../public-assets.json',import.meta.url),'utf8'));
 const worker=makeWebsiteWorker(assets,()=>{throw Error('unexpected origin fetch')});
 const urls=Array.from(assets['/sitemap-public.xml'][0].matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]+)<\/loc>/g),match=>match[1]);
 assert.equal(urls.length,30);assert.equal(new Set(urls).size,30);
 for(const url of urls){
  const r=await worker.fetch(new Request(url));assert.equal(r.status,200,url);
  const html=await r.text();assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url);
  assert.doesNotMatch(html,/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i,url);
 }
 assert.match(assets['/sitemap.xml'][0],/https:\/\/sparksprint\.ca\/offers\/assets\/sitemap\.xml/);
});
