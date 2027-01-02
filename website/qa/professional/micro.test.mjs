import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {enhanceProfessionalHome,withProfessionalMicroInteractions} from '../../src/professional-micro.mjs';
import {professionalHome} from '../../src/professional-home.mjs';
import {carouselState,nextOffset,mountCarousel} from '../../src/professional-micro-client.mjs';
const html=enhanceProfessionalHome(professionalHome);
test('original carousel links retained; only progressive controls and sample disclosure added',()=>{
 assert.equal((html.match(/data-ss-carousel-track tabindex="0"/g)||[]).length,2);
 assert.equal((html.match(/aria-roledescription="carousel"/g)||[]).length,2);
 for(const id of ['ss-pro-industry-carousel','ss-pro-services-carousel']){
  assert.equal((html.match(new RegExp('aria-controls="'+id+'"','g'))||[]).length,2);
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 }
 assert.equal((html.match(/data-ss-carousel-controls hidden/g)||[]).length,2);
 assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[...professionalHome.matchAll(/href="([^"]+)"/g)].map(m=>m[1]));
 assert.match(html,/<details class="ss-pro-demo-details"><summary>Explore the sample handoff/);
 assert.match(html,/No message is sent and no live action occurs/);
 assert.doesNotMatch(html,/<form\b|<script\b|<iframe\b/);
});
test('bounded offsets from actual geometry, accessible start/end progress',()=>{
 const cards=[0,120,240,360].map(left=>({left,width:100}));
 let s=carouselState({left:0,width:250,scrollWidth:460,cards});
 assert.deepEqual([s.start,s.end,s.first,s.last,s.total],[true,false,1,3,4]);
 assert.equal(nextOffset(s,'next'),120);assert.equal(nextOffset(s,'prev'),0);assert.equal(nextOffset(s,'end'),210);
 s=carouselState({left:120,width:250,scrollWidth:460,cards});
 assert.deepEqual([s.start,s.end,s.first,s.last],[false,false,2,4]);
 assert.equal(nextOffset(s,'next'),210);assert.equal(nextOffset(s,'prev'),0);
 s=carouselState({left:210,width:250,scrollWidth:460,cards});
 assert.equal(s.end,true);assert.equal(nextOffset(s,'next'),210);assert.equal(nextOffset(s,'prev'),120);
 const all=carouselState({left:0,width:500,scrollWidth:460,cards});assert.equal(all.max,0);assert.equal(all.start,true);assert.equal(all.end,true);
});
test('first card snap point is semantic start even if inline layout introduces two pixels of inset',()=>{
 const cards=[2,122,242,362].map(left=>({left,width:100}));
 const s=carouselState({left:2,width:250,scrollWidth:464,cards});
 assert.equal(s.start,true);assert.equal(s.firstSnap,2);assert.equal(nextOffset(s,'prev'),2);assert.equal(nextOffset(s,'home'),2);assert.equal(nextOffset(s,'next'),122);
 const beforeSnap=carouselState({left:0,width:250,scrollWidth:464,cards});
 assert.equal(beforeSnap.start,true);
 const later=carouselState({left:122,width:250,scrollWidth:464,cards});
 assert.equal(later.start,false);
});
test('mounted controls preserve focus, scroll on arrow, reduced motion, status and no duplicates',async()=>{
 function button(){const hooks={},attrs={};return {hooks,attrs,setAttribute(k,v){attrs[k]=v},addEventListener(k,f){hooks[k]=f}}}
 const prev=button(),next=button(),status={textContent:''},controls={hidden:true},events={};const moves=[];
 const track={scrollLeft:0,clientLeft:0,clientWidth:250,scrollWidth:460,tabIndex:0,children:[0,120,240,360].map(left=>({getBoundingClientRect:()=>({left:left-track.scrollLeft,width:100})})),getBoundingClientRect:()=>({left:0}),addEventListener(k,f){events[k]=f},scrollTo(m){moves.push(m);this.scrollLeft=m.left;events.scroll()}};
 const root={dataset:{},querySelector(s){return ({'[data-ss-carousel-track]':track,'[data-ss-carousel-controls]':controls,'[data-ss-carousel-prev]':prev,'[data-ss-carousel-next]':next,'[data-ss-carousel-status]':status})[s]}};
 const original=globalThis.matchMedia;globalThis.matchMedia=()=>({matches:true});
 try{
  assert.equal(mountCarousel(root),true);assert.equal(mountCarousel(root),false);assert.equal(controls.hidden,false);assert.equal(prev.attrs['aria-disabled'],'true');assert.equal(status.textContent,'Items 1–3 of 4');
  prev.hooks.click();assert.equal(moves.length,0);next.hooks.click();assert.deepEqual(moves[0],{left:120,behavior:'auto'});
  assert.equal(prev.attrs['aria-disabled'],'false');await new Promise(r=>setTimeout(r,120));
  let prevented=false;events.keydown({key:'End',target:{},preventDefault(){prevented=true}});assert.equal(prevented,false);assert.equal(moves.length,1);
  events.keydown({key:'End',target:track,preventDefault(){prevented=true}});assert.equal(prevented,true);assert.equal(moves[1].left,210);
  await new Promise(r=>setTimeout(r,120));assert.equal(next.attrs['aria-disabled'],'true');next.hooks.click();assert.equal(moves.length,2);
  assert.match(status.textContent,/of 4/);
 }finally{if(original===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=original}
});
test('first-party script/style route guards, only home gets JS; no existing response changes',async()=>{
 const css=readFileSync(new URL('../../src/professional-micro.css',import.meta.url),'utf8'),script=readFileSync(new URL('../../src/professional-micro-client.mjs',import.meta.url),'utf8');
 const calls=[];
 const base={fetch:async req=>{const u=new URL(req.url);calls.push(u.pathname);return new Response('<html><head><link rel="canonical" href="https://sparksprint.ca'+u.pathname+'"></head><main class="ss-pro-home">fixture</main></html>',{headers:{'content-type':'text/html','etag':'original'}})}};
 const w=withProfessionalMicroInteractions(base,{script,stylesheet:css,paths:['/','/solutions/clinics/']});
 const get=(p,method='GET',host='https://sparksprint.ca')=>w.fetch(new Request(host+p,{method}),{},{});
 const cssPath='/assets/ss-professional-micro-v1.css',jsPath='/assets/ss-professional-micro-v1.mjs';
 const h=await(await get('/')).text();assert.match(h,/ss-professional-micro-v1\.mjs/);assert.match(h,/ss-professional-micro-v1\.css/);
 assert.doesNotMatch(await(await get('/solutions/clinics/')).text(),/\.mjs/);
 assert.doesNotMatch(await(await get('/unrelated/')).text(),/ss-professional-micro/);
 assert.equal(await(await get(cssPath)).text(),css);assert.equal(await(await get(jsPath)).text(),script);
 assert.equal(await(await get(jsPath,'HEAD')).text(),'');
 const n=calls.length;await get(jsPath,'POST');await get(cssPath+'?x=1');await get(jsPath,'GET','https://foreign.invalid');assert.equal(calls.length,n+3);
 assert.match(css,/prefers-reduced-motion:reduce/);assert.match(css,/focus-visible/);assert.match(css,/scroll-snap-type/);assert.match(css,/scroll-padding-inline:0;padding:4px 0 12px/);
 assert.doesNotMatch(script,/\bfetch\s*\(|XMLHttpRequest|setInterval|sendBeacon|WebSocket/);
});
test('candidate micro assets are served and existing CSP permits first-party module',async()=>{
 if(!process.env.SPARK_EXACT_CANDIDATE_SOURCE)return;
 globalThis.fetch=async()=>new Response('synthetic origin',{status:404});
 const {default:w}=await import(pathToFileURL(process.env.SPARK_EXACT_CANDIDATE_SOURCE));
 const get=(p,method='GET')=>w.fetch(new Request('https://sparksprint.ca'+p,{method}),{},{});
 const r=await get('/'),body=await r.text(),csp=r.headers.get('content-security-policy')||body.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1]||'';
 assert.match(csp,/script-src[^;]*'self'/);assert.match(csp,/style-src[^;]*'self'/);
 assert.equal((body.match(/data-ss-carousel-track tabindex="0"/g)||[]).length,2);
 assert.match(body,/ss-professional-micro-v1\.mjs/);
 const js=await get('/assets/ss-professional-micro-v1.mjs');assert.equal(js.status,200);assert.match(js.headers.get('content-type'),/javascript/);
 const css=await get('/assets/ss-professional-micro-v1.css');assert.equal(css.status,200);
 assert.doesNotMatch(await(await get('/solutions/clinics/')).text(),/ss-professional-micro-v1\.mjs/);
});
