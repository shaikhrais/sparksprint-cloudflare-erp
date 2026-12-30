import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const originCalls = [];
globalThis.fetch = async request => {
  originCalls.push(request.url);
  return new Response('synthetic origin', {status:404,headers:{'X-Robots-Tag':'noindex'}});
};
const manifest = JSON.parse(readFileSync(new URL('../release-manifest.json',import.meta.url)));
const { default: worker } = await import('../dist/worker.mjs');
const request = (path, method='GET', host='https://sparksprint.ca') =>
  worker.fetch(new Request(host+path,{method}),{},{});
const body = async path => (await request(path)).text();
test('production artifact matches reviewed release digest and provenance comment', () => {
  const source = readFileSync(new URL('../dist/worker.mjs',import.meta.url),'utf8');
  const hash = s => createHash('sha256').update(s).digest('hex');
  assert.equal(hash(source),manifest.candidateSha256);
  const base=readFileSync(new URL('../dist/worker-before-education.mjs',import.meta.url),'utf8');
  assert.equal(hash(base),manifest.educationBaseCandidateSha256);
  assert.ok(base.endsWith(manifest.provenanceComment+'\n'));
  assert.ok(source.includes(manifest.provenanceComment+'\n'));assert.match(readFileSync(new URL('../dist/worker-before-growth.mjs',import.meta.url),'utf8'),/export default withBlogEducation\(EDUCATION_BASE_WEBSITE,/);
  assert.equal(hash(readFileSync(new URL('../dist/worker-before-growth.mjs',import.meta.url),'utf8')),manifest.growthBaseCandidateSha256);assert.match(source,/export default withCommunityGrowth\(GROWTH_BASE_WEBSITE,/);
  assert.equal(manifest.sourceVersion,'d2f5fc89');
});
test('all production sitemap entries load, self-canonicalize and permit indexing', async () => {
  const response=await request('/sitemap-public.xml');assert.equal(response.status,200);
  const urls=[...(await response.text()).matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]*)<\/loc>/g)].map(m=>m[1]);
  assert.equal(urls.length,manifest.publicSitemapCount);assert.equal(new Set(urls).size,urls.length);
  for(const url of urls){
    const r=await request(new URL(url).pathname);
    assert.equal(r.status,200,url);
    const html=await r.text();
    assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),url);
    assert.doesNotMatch(html,/<meta[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i,url);
    assert.doesNotMatch(r.headers.get('X-Robots-Tag')||'',/noindex/i,url);
  }
});
test('terms notice remains removed and canonical stays public', async () => {
  const html=await body('/terms-and-conditions/');
  assert.doesNotMatch(html,/Existing WordPress policy reproduced below for reference/);
  assert.match(html,/<link rel="canonical" href="https:\/\/sparksprint\.ca\/terms-and-conditions\/">/);
});
test('community episode 4, article image and blog listing match the live release', async () => {
  const p='/community-04-customer-communication-channels-for-small-business/';
  assert.ok((await body(p)).includes('href="https://sparksprint.ca'+p+'"'));
  assert.ok((await body('/category/beyond-news/')).includes(p));
  const image=await request('/assets/blog/community-04-customer-communication-1200.webp');
  assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/webp/);
  assert.equal((await image.arrayBuffer()).byteLength,101012);
});
test('root sitemap retains campaign sitemap and homepage keeps consent script', async () => {
  assert.match(await body('/sitemap.xml'),/https:\/\/sparksprint\.ca\/offers\/assets\/sitemap\.xml/);
  assert.match(await body('/'),/ss-analytics-consent-v2\.js/);
});
test('HEAD, canonical alias, preview and private routes remain unchanged', async () => {
  const r=await request('/','HEAD');assert.equal(r.status,200);assert.equal(await r.text(),'');
  const a=await request('/terms-and-conditions/index.html?foo=bar');
  assert.equal(a.status,301);assert.equal(a.headers.get('Location'),'https://sparksprint.ca/terms-and-conditions/?foo=bar');
  const preview=await request('/terms-and-conditions/','GET','https://sparksprint-public-website.itpro-mohammed.workers.dev');
  assert.equal(preview.headers.get('X-Robots-Tag'),'noindex, nofollow');
  const privatePage=await request('/my-account/');
  assert.equal(privatePage.status,404);assert.equal(privatePage.headers.get('X-Robots-Tag'),'noindex');
  assert.ok(originCalls.includes('https://sparksprint.pages.dev/my-account/'));
});

