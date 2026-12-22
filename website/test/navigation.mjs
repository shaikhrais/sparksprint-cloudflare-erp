import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404});
const {default:worker}=await import('../dist/worker.mjs');
const get=async path=>worker.fetch(new Request('https://sparksprint.ca'+path),{},{});
test('all public menus separate assessments from service links',async()=>{
 const sitemap=await(await get('/sitemap-public.xml')).text();
 for(const [,url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)){
  const html=await(await get(new URL(url).pathname)).text();
  const header=html.match(/<header class="brand-header">[\s\S]*?<\/header>/)?.[0];
  assert.ok(header,url);
  assert.match(header,/<\/details><a class="brand-assessment" href="\/offers\/">Free Assessment<\/a><a class="brand-phone"/,url);
  assert.doesNotMatch(header,/Free business assessments/);
  assert.match(header,/<a href="\/services\/">Services<\/a><ul class="brand-submenu">/);
  assert.match(html,/href="\/assets\/ss-navigation-v1.css"/);
 }
 const css=await get('/assets/ss-navigation-v2.css');
 assert.equal(css.status,200);
 assert.match(css.headers.get('content-type'),/text\/css/);
 assert.equal((await get('/assets/ss-navigation-v2.css')).status,200);
 assert.equal((await worker.fetch(new Request('https://sparksprint.ca/assets/ss-navigation-v2.css',{method:'HEAD'}),{},{})).status,200);
});
