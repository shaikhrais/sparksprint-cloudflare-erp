import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {withMichaelWebsiteChat} from '../src/michael-chat-wrapper.mjs';
const calls=[];
globalThis.fetch=async input=>{calls.push(input.url);return new Response('fixture origin',{status:404,headers:{'X-Robots-Tag':'noindex'}})};
const {default:worker}=await import('../dist/worker.mjs');
const allowed={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:true})}};
const request=(path,env={},init={},origin='https://sparksprint.ca')=>worker.fetch(new Request(origin+path,init),env,{});
const api=(message='What services does Spark Sprint offer?',env=allowed,origin='https://sparksprint.ca')=>request('/api/michael/chat',env,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://sparksprint.ca','CF-Connecting-IP':'192.0.2.12'},body:JSON.stringify({message})},origin);
test('feature off and missing limiter both fail closed without alteration to canonical site',async()=>{
 for(const env of [{},{MICHAEL_CHAT_ENABLED:'true'},{MICHAEL_CHAT_RATE_LIMIT:allowed.MICHAEL_CHAT_RATE_LIMIT}]){
   let page=await request('/',env);assert.equal(page.status,200);assert.doesNotMatch(await page.text(),/id="ss-michael-dialog"/);
   assert.equal((await api('Hello',env)).status,503);assert.equal((await request('/assets/ss-michael-chat-v1.mjs',env)).status,404);
 }
 assert.equal(calls.filter(x=>x.includes('/api/michael/chat')).length,0);
});
test('actual artifact injects only public self-canonical routes and preserves consultation, SEO, notice, and HEAD',async()=>{
 const sitemap=await (await request('/sitemap-public.xml',allowed)).text();const paths=[...sitemap.matchAll(/<loc>(https:\/\/sparksprint\.ca[^<]*)<\/loc>/g)].map(x=>new URL(x[1]).pathname);assert.ok(paths.length>30);
 for(const path of paths){const r=await request(path,allowed);const html=await r.text();assert.equal(r.status,200);assert.ok(html.includes('<link rel="canonical" href="https://sparksprint.ca'+path+'">'));assert.match(html,/id="ss-michael-dialog"/,path);assert.equal((html.match(/id="ss-michael-dialog"/g)||[]).length,1);assert.equal(r.headers.get('cache-control'),'private, no-store')}
 const homepage=await(await request('/',allowed)).text();assert.match(homepage,/id="ss-consultation-dialog"/);assert.match(homepage,/ss-analytics-consent-v2\.js/);assert.match(homepage,/data-michael-preconnect/);assert.match(homepage,/Voice assistant/);assert.match(homepage,/data-michael-contact-form/);assert.match(homepage,/id="ss-michael-help-launch"/);assert.match(homepage,/data-michael-help-panel/);assert.match(homepage,/pattern="\[0-9\]\{10\}"/);assert.doesNotMatch(homepage,/https:\/\/api\.openai\.com|apiKey|MICHAEL_CHAT_RATE_LIMIT/);
 let r=await request('/',allowed,{method:'HEAD'});assert.equal(await r.text(),'');
 r=await request('/',allowed,{},'https://sparksprint-public-website.example.workers.dev');assert.doesNotMatch(await r.text(),/id="ss-michael-dialog"/);
 r=await request('/my-account/',allowed);assert.equal(r.status,404);assert.doesNotMatch(await r.text(),/id="ss-michael-dialog"/);
 r=await request('/offers/',allowed);assert.doesNotMatch(await r.text(),/id="ss-michael-dialog"/);
 let alias=await request('/terms-and-conditions/index.html?x=1',allowed);assert.equal(alias.status,301);assert.equal(alias.headers.get('location'),'https://sparksprint.ca/terms-and-conditions/?x=1');
});
test('public same-origin API actual provider, safe errors, limiter and no proxy fallback',async()=>{
 const r=await api();assert.equal(r.status,200);assert.match(r.headers.get('cache-control')||'',/no-store/);const d=await r.json();assert.equal(d.ok,true);assert.equal(typeof d.answer,'string');assert.ok(d.answer.length>0);assert.ok(Array.isArray(d.sourceIds));assert.equal(typeof d.requestId,'string');
 const denied=await api('What services do you offer?',{...allowed,MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:false})}});assert.equal(denied.status,429);
 const broken=await api('Hello',{...allowed,MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>{throw Error('test unavailable')}}});assert.equal(broken.status,503);
 const wrongHost=await api('Hello',allowed,'https://campaign.sparksprint.ca');assert.equal(wrongHost.status,404);
 const get=await request('/api/michael/chat',allowed);assert.equal(get.status,405);
 const wrongOrigin=await request('/api/michael/chat',allowed,{method:'POST',headers:{'content-type':'application/json','origin':'https://evil.invalid','CF-Connecting-IP':'192.0.2.13'},body:'{"message":"Hello"}'});assert.ok([400,403].includes(wrongOrigin.status));
 assert.equal(calls.filter(x=>x.includes('/api/michael/chat')).length,0);
});
test('wrapper keeps private/noncanonical and incompatible CSP pages unchanged, and never executes chat handler when disabled',async()=>{
 let provider=0;const base={fetch:async()=>new Response('<html><head><link rel="canonical" href="https://sparksprint.ca/"><meta name="robots" content="noindex"></head><body>private</body></html>',{headers:{'content-type':'text/html','etag':'original'}})};
 let wrapped=withMichaelWebsiteChat(base,{handle:()=>{provider++;return new Response('never')},createLimiter:()=>{},knowledge:[],client:'',stylesheet:'',publicPaths:['/']});
 let r=await wrapped.fetch(new Request('https://sparksprint.ca/'),allowed,{});assert.equal(r.headers.get('etag'),'original');assert.doesNotMatch(await r.text(),/ss-michael-dialog/);
 r=await wrapped.fetch(new Request('https://sparksprint.ca/api/michael/chat'),{},{});assert.equal(r.status,503);assert.equal(provider,0);
});

test('actual public approved Pocket TTS bytes are exact-source matched, gated, and private paths denied',async()=>{
 const reply=await(await api()).json();assert.equal(reply.sourceIds.length,1);assert.equal(reply.voice.provider,'pocket-tts');assert.equal(reply.voice.voice,'michael');assert.equal(reply.voice.audience,'public');
 assert.equal(reply.voice.answerSha256,createHash('sha256').update(reply.answer).digest('hex'));
 const r=await request(reply.voice.path,allowed);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'audio/mpeg');assert.equal(Number(r.headers.get('content-length')),reply.voice.bytes);
 const bytes=Buffer.from(await r.arrayBuffer());assert.equal(bytes.length,reply.voice.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),reply.voice.audioSha256);
 const head=await request(reply.voice.path,allowed,{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
 assert.equal((await request(reply.voice.path,{})).status,404);
 assert.equal((await request(reply.voice.path,allowed,{},'https://campaign.sparksprint.ca')).status,404);
 assert.equal((await request(reply.voice.path+'?x=1',allowed)).status,404);
 assert.equal((await request('/assets/michael-chat-voice/ssm-private-'+reply.voice.answerSha256+'.mp3',allowed)).status,404);
 const unknown=await(await api('Quantum penguin wallpaper zebra unrelated topic')).json();assert.equal(unknown.voice,undefined);
 const home=await(await request('/',allowed)).text();assert.match(home,/media-src 'self' blob:/);assert.match(home,/data-michael-play-intro hidden/);
});

test('private rate-limit service binding uses actual shared service contract; missing or failed binding fails closed',async()=>{
 let observed=[];
 const service={fetch:async req=>{observed.push({url:req.url,method:req.method,body:await req.json()});return new Response(JSON.stringify({allowed:true,retryAfter:60}),{headers:{'content-type':'application/json'}})}};
 const env={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT_SERVICE:service};
 const reply=await api('What services does Spark Sprint offer?',env);assert.equal(reply.status,200);const d=await reply.json();assert.equal(d.voice.audience,'public');
 assert.equal(observed.length,1);assert.equal(observed[0].url,'https://michael-chat-limit.internal/v1/limit/public');assert.equal(observed[0].method,'POST');
 assert.deepEqual(Object.keys(observed[0].body),['principalKey']);assert.match(observed[0].body.principalKey,/^[a-f0-9]{64}$/);assert.notEqual(observed[0].body.principalKey,'192.0.2.12');
 assert.match(await(await request('/',env)).text(),/id="ss-michael-dialog"/);assert.equal((await request(d.voice.path,env)).status,200);
 for(const response of [new Response('bad',{status:500}),new Response('{"allowed":"yes","retryAfter":60}',{status:200,headers:{'content-type':'application/json'}})]){
  const r=await api('Hello',{...env,MICHAEL_CHAT_RATE_LIMIT_SERVICE:{fetch:async()=>response.clone()}});assert.equal(r.status,503)
 }
 const denied=await api('Hello',{...env,MICHAEL_CHAT_RATE_LIMIT_SERVICE:{fetch:async()=>new Response('{"allowed":false,"retryAfter":60}',{status:200,headers:{'content-type':'application/json'}})}});assert.equal(denied.status,429);
 const nativeBroken=await api('Hello',{...env,MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>{throw Error('fixture')}}});assert.equal(nativeBroken.status,503);assert.equal(observed.length,1);
 assert.equal((await api('Hello',{MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT_SERVICE:{}})).status,503);
});
