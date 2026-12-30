import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404});
const {default:worker}=await import(process.env.BLOG_TEST_WORKER||'../dist/worker.mjs');
const get=path=>worker.fetch(new Request('https://sparksprint.ca'+path),{},{});
const html=await (await get('/category/beyond-news/')).text();
const cards=[...html.matchAll(/<article\b[^>]*ss-editorial-card[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
test('every guide has one image, image-first layout, category, heading and action',()=>{
 assert.equal(cards.length,22);
 for(const card of cards){
  assert.equal((card.match(/<img\b/g)||[]).length,1,card.slice(0,240));
  assert.match(card,/^<article[^>]*><a class="ss-blog-list-image"/);
  assert.ok(card.indexOf('ss-blog-list-image')<card.indexOf('ss-editorial-category'));
  assert.match(card,/<h2><a href="\/[^"]+\/">/);
  assert.match(card,/class="ss-editorial-link"/);
 }
});
test('all twelve published episodes are unique and start with Episode 01 in numerical order',()=>{
 const episodes=cards.map(c=>Number((c.match(/Episode\s+(\d+)/)||[])[1])).filter(Number.isFinite);
 assert.deepEqual(episodes,[1,2,3,4,5,6,7,8,9,10,11,12]);
 assert.match(cards[0],/href="\/customer-retention-for-small-businesses\/"/);
});
test('all article destinations remain available including live Episode 05',async()=>{
 for(const card of cards){const path=card.match(/<h2><a href="([^"]+)"/)[1];assert.equal((await get(path)).status,200,path);}
 const image=await get('/assets/blog/community-05-loyalty-1200.webp');
 assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/webp/);
});
test('every thumbnail is served as actual image bytes with working HEAD',async()=>{
 for(const card of cards){
  const path=card.match(/<img[^>]*src="([^"]+)"/)[1];
  const response=await get(path);assert.equal(response.status,200,path);
  assert.match(response.headers.get('content-type'),/^image\/(webp|jpeg)/);
  const bytes=new Uint8Array(await response.arrayBuffer());assert.ok(bytes.length>10000,path);
  const header=String.fromCharCode(...bytes.slice(0,4));
  assert.ok(header==='RIFF'||bytes[0]===255&&bytes[1]===216,path);
  const head=await worker.fetch(new Request('https://sparksprint.ca'+path,{method:'HEAD'}),{},{});
  assert.equal(head.status,200);assert.equal(await head.text(),'');
 }
});
test('shared styles enforce equal image ratio and responsive card columns',async()=>{
 const css=await(await get('/assets/ss-community-blog-v4.css')).text();
 assert.match(css,/\.ss-editorial-grid \.ss-blog-list-image img\{[^}]*height:100%;aspect-ratio:16\/9;object-fit:cover/);
 assert.match(css,/@media\(max-width:1000px\)/);
 assert.match(css,/@media\(max-width:640px\)/);
 assert.match(css,/\.ss-editorial-grid \.ss-editorial-link\{margin-top:auto/);
});
