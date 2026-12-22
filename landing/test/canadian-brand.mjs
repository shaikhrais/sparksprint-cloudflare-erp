import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
const {default:w}=await import('../dist/published-worker.mjs');
const request=p=>w.fetch(new Request('https://sparksprint.ca'+p),{});
test('public campaigns have branded header and only mount-local gold emblem bytes',async()=>{
 const source=JSON.parse(readFileSync(new URL('../published/base-assets.json',import.meta.url),'utf8'));
 const paths=Object.keys(source).filter(p=>p==='/'||/^\/(offers|guides)\/[a-z0-9-]+\/$/.test(p));
 assert.ok(paths.length>=25);
 for(const path of paths){const res=await request(path==='/'?'/offers/':path);assert.equal(res.status,200,path);const html=await res.text();assert.match(html,/<img class="ss-canada-emblem" src="\/offers\/assets\/images\/made-in-canada-gold-v1\.webp" alt="Made in Canada"/,path);}
 const asset=await request('/offers/assets/images/made-in-canada-gold-v1.webp');
 assert.equal(asset.status,200);assert.equal(asset.headers.get('Content-Type'),'image/webp');assert.equal(createHash('sha256').update(new Uint8Array(await asset.arrayBuffer())).digest('hex'),'4320f0764eb2c5c9551662af0e38bd54e7b288dcca10255a6d62c4d14b880f1d');
});
