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
