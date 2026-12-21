import {test} from 'node:test';import assert from 'node:assert/strict';import {mountCampaign} from '../src/path-mount.mjs';
const req=p=>new Request('https://sparksprint.ca'+p);
test('preserves SEO slugs and website links while scoping campaign assets',async()=>{
 const w=mountCampaign({fetch:()=>new Response('<a href="/offers/local-seo-hamilton/">Offer</a><a href="/guides/qr-code-offer-inquiry-hamilton/">Guide</a><a href="https://sparksprint.ca/about/">About</a><img src="/logo.webp"><script src="/app.mjs"></script><link rel="canonical" href="https://campaign.sparksprint.ca/offers/local-seo-hamilton/">',{headers:{'Content-Type':'text/html'}})});
 const body=await(await w.fetch(req('/offers/local-seo-hamilton/'),{})).text();assert.match(body,/href="\/offers\/local-seo-hamilton\/"/);assert.match(body,/src="\/offers\/assets\/logo.webp"/);assert.match(body,/href="\/guides\/qr-code-offer-inquiry-hamilton\/"/);assert.match(body,/https:\/\/sparksprint.ca\/about\//);assert.match(body,/https:\/\/sparksprint.ca\/offers\/local-seo-hamilton\//);
 assert.equal((await w.fetch(req('/'),{})).status,404);assert.equal((await w.fetch(req('/about/'),{})).status,404);
});
test('maps campaign index and assets to existing handlers',async()=>{
 const seen=[];const w=mountCampaign({fetch:r=>{seen.push(r.url);return new Response('ok')}});
 for(const p of ['/offers/','/offers/assets/app.mjs','/guides/a/'])await w.fetch(req(p),{});
 assert.deepEqual(seen,['https://campaign.sparksprint.ca/','https://campaign.sparksprint.ca/app.mjs','https://campaign.sparksprint.ca/guides/a/']);
});
test('preserves payload and verifies original browser origin before adapting',async()=>{
 const w=mountCampaign({async fetch(r){assert.equal(r.url,'https://campaign.sparksprint.ca/api/public/inquiries');assert.equal(r.headers.get('Origin'),'https://campaign.sparksprint.ca');assert.equal(await r.text(),'{"x":1}');return Response.json({ok:true})}});
 const url='https://sparksprint.ca/offers/assets/api/public/inquiries';assert.equal((await w.fetch(new Request(url,{method:'POST',headers:{Origin:'https://sparksprint.ca'},body:'{"x":1}'}),{})).status,200);
 for(const o of ['https://evil.example','https://campaign.sparksprint.ca',''])assert.equal((await w.fetch(new Request(url,{method:'POST',headers:o?{Origin:o}:{},body:'{}'}),{})).status,403);
});
test('redirects legacy URLs without changing meaningful SEO slugs',async()=>{
 const w=mountCampaign({fetch(){throw Error()}});
 for(const [input,expected] of [['https://campaign.sparksprint.ca/offers/local-seo-hamilton/?utm=x','https://sparksprint.ca/offers/local-seo-hamilton/?utm=x'],['https://sparksprint.ca/dsfs/offers/local-seo-hamilton/','https://sparksprint.ca/offers/local-seo-hamilton/'],['https://sparksprint.ca/offers','https://sparksprint.ca/offers/']])assert.equal((await w.fetch(new Request(input),{})).headers.get('Location'),expected);
});
test('rewrites API endpoints and leaves relative module imports unchanged',async()=>{
 const w=mountCampaign({fetch:()=>new Response("import './form.mjs';fetch('/api/config');const a='https://campaign.sparksprint.ca/';",{headers:{'Content-Type':'application/javascript'}})});const body=await(await w.fetch(req('/offers/assets/app.mjs'),{})).text();assert.match(body,/import '\.\/form.mjs'/);assert.match(body,/fetch\('\/offers\/assets\/api\/config'\)/);assert.match(body,/https:\/\/sparksprint.ca\/offers\//);
});
test('does not corrupt self-closing SVG image markup',async()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg"><rect width="41" height="41" fill="white"/><path d="M4 4h7v1h-7z"/></svg>';
 const w=mountCampaign({fetch:()=>new Response(svg,{headers:{'Content-Type':'image/svg+xml'}})});
 assert.equal(await(await w.fetch(req('/offers/assets/qr/home.svg'),{})).text(),svg);
});
test('rewrites real URL strings without altering self-closing HTML tags',async()=>{
 const html='<img src="/logo.webp"/><input value="hello"/><a href="/">Home</a>';
 const w=mountCampaign({fetch:()=>new Response(html,{headers:{'Content-Type':'text/html'}})});
 assert.equal(await(await w.fetch(req('/offers/'),{})).text(),'<img src="/offers/assets/logo.webp"/><input value="hello"/><a href="/offers/">Home</a>');
});
