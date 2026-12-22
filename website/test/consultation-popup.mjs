import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
globalThis.fetch=async()=>new Response('synthetic origin',{status:404});
const {default:worker}=await import(process.env.CONSULTATION_TEST_WORKER||'../dist/worker.mjs');
const get=(path,method='GET')=>worker.fetch(new Request('https://sparksprint.ca'+path,{method}),{},{});
test('article consultation links open one accessible dialog with the approved form',async()=>{
 const html=await(await get('/community-02-understand-small-business-customers/')).text();
 assert.match(html,/<a[^>]*href="(?:https:\/\/sparksprint.ca)?\/book-a-marketing-consultation\/"[^>]*data-ss-consultation[^>]*aria-haspopup="dialog"/);
 assert.equal((html.match(/id="ss-consultation-dialog"/g)||[]).length,1);
 assert.match(html,/<dialog[^>]*aria-labelledby="ss-consultation-title"/);
 assert.match(html,/<form data-inquiry-type="consultation" method="post">/);
 for(const name of ['name','phone','email','website','message','permission','source_page'])assert.ok(html.includes('name="'+name+'"'));
 assert.match(html,/<button type="submit" disabled>/);
 assert.match(html,/ss-consultation-popup-v4.mjs/);
 assert.doesNotMatch(html,/form-action 'none'/);
 assert.doesNotMatch(html,/<script[^>]*src="https:\/\/(?:www\.)?(?:googletagmanager|google-analytics)\.com/);
});
test('direct consultation URL opens the same popup without the old marketing detour',async()=>{
 const html=await(await get('/book-a-marketing-consultation/')).text();
 assert.match(html,/<body data-consultation-autostart/);
 assert.doesNotMatch(html,/What we discuss|migration-copy/);
 assert.doesNotMatch(html,/<script[^>]*ss-inquiry-v2.mjs/);
 assert.equal((html.match(/<form\b/g)||[]).length,1);
 assert.match(html,/<link rel="canonical" href="https:\/\/sparksprint.ca\/book-a-marketing-consultation\/">/);
});
test('existing contact form keeps its own handler alongside the separate consultation form',async()=>{
 const html=await(await get('/contact-us/')).text();
 assert.match(html,/form data-inquiry-type="contact"/);
 assert.match(html,/ss-inquiry-v2.mjs/);
 const client=await(await get('/assets/ss-consultation-popup-v4.mjs')).text();
 assert.match(client,/const form=dialog.querySelector\('form'\)/);
 const helper=await(await get('/assets/ss-consultation-fetch-v4.mjs')).text();
 assert.match(helper,/export async function leadFetch/);
 assert.match(helper,/ss-analytics-consent-v2/);
 assert.match(helper,/X-SS-Analytics-Consent/);
});
test('popup assets support HEAD and do not inject a popup into private or missing pages',async()=>{
 for(const p of ['/assets/ss-consultation-popup-v4.mjs','/assets/ss-consultation-popup-v4.css','/assets/ss-consultation-fetch-v4.mjs','/assets/ss-consultation-form-v4.mjs','/assets/ss-consultation-intake-v4.mjs']){
  assert.equal((await get(p)).status,200);const head=await get(p,'HEAD');assert.equal(head.status,200);assert.equal(await head.text(),'');
 }
 assert.equal((await get('/my-account/')).status,404);
 assert.equal((await get('/not-a-public-route/')).status,404);
 const intake=await(await get('/assets/ss-consultation-intake-v4.mjs')).text();
 assert.match(intake,/new URL\('\/offers\/assets\/api\/public\/inquiries',origin\)/);
 assert.match(intake,/Idempotency-Key/);
});

function popupFixture({available=true}={}){
 const events={},classes=new Set();let attachCount=0,configCalls=0,focused=null;
 const button={disabled:true},name={focus(){focused='name'}},notice={textContent:''},close={addEventListener(n,f){events.closeClick=f}};
 const sourceField={value:'',defaultValue:''},message={maxLength:1000};
 const form={values:{name:'draft'},addEventListener(){},querySelector(s){return s.includes('submit')?button:s.includes('source_page')?sourceField:s.includes('textarea')?message:name}};
 const opener={isConnected:true,focus(){focused='opener'}};
 const dialog={open:false,querySelector(s){return s==='form'?form:s==='[data-mode-notice]'?notice:close},showModal(){this.open=true},close(){this.open=false;events.dialogClose?.()},addEventListener(n,f){events['dialog'+n[0].toUpperCase()+n.slice(1)]=f}};
 const document={getElementById(){return dialog},activeElement:opener,body:{classList:{add(s){classes.add(s)},remove(s){classes.delete(s)}},hasAttribute(){return false}},addEventListener(n,f){events[n]=f},querySelector(){return {href:'https://sparksprint.ca/community-02-understand-small-business-customers/?private=value#part'}}};
 const source=readFileSync(new URL('../src/consultation-popup-client.mjs',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/^export /gm,'');
 vm.runInNewContext(source,{URL,document,location:{origin:'https://sparksprint.ca'},leadFetch(){},attachInquiryForm(){attachCount++},fetch:async()=>{configCalls++;return {ok:available,json:async()=>({mode:available?'live':'offline'})}}});
 const click=()=>{let prevented=false;events.click({button:0,target:{closest(){return opener}},preventDefault(){prevented=true}});return prevented};
 return {events,classes,form,dialog,button,notice,click,sourceField,message,get focused(){return focused},get attachCount(){return attachCount},get configCalls(){return configCalls}};
}
test('popup keeps draft and page context, restores focus and attaches the form once across reopen',async()=>{
 const p=popupFixture();assert.equal(p.click(),true);assert.equal(p.dialog.open,true);assert.equal(p.focused,'name');
 await new Promise(setImmediate);assert.equal(p.attachCount,1);assert.equal(p.button.disabled,false);
 p.events.closeClick();assert.equal(p.dialog.open,false);assert.equal(p.focused,'opener');assert.equal(p.classes.size,0);
 p.click();await new Promise(setImmediate);assert.equal(p.form.values.name,'draft');assert.equal(p.attachCount,1);assert.equal(p.configCalls,1);
 assert.equal(p.sourceField.value,'https://sparksprint.ca/community-02-understand-small-business-customers/');
 assert.ok(p.message.maxLength<1000);
});
test('source page is persisted in the accepted message field without query strings, extra API fields or overflow',()=>{
 const source=readFileSync(new URL('../src/consultation-popup-client.mjs',import.meta.url),'utf8').replace(/^import[^\n]+\n/gm,'').replace(/^export /gm,'');
 const context={URL,document:{getElementById(){return null}}};vm.runInNewContext(source,context);
 const payload={type:'consultation',fields:{name:'QA',message:'x'.repeat(1000),permission:true}};
 const result=context.withConsultationSource(payload,'https://sparksprint.ca/community-02-understand-small-business-customers/?secret=hidden#part');
 assert.ok(result.fields.message.length<=1000);
 assert.match(result.fields.message,/Source page: https:\/\/sparksprint.ca\/community-02-understand-small-business-customers\/$/);
 assert.doesNotMatch(result.fields.message,/secret|hidden|#part/);
 assert.deepEqual(Object.keys(result.fields),Object.keys(payload.fields));
 assert.throws(()=>context.withConsultationSource(payload,'https://unapproved.example/blog/'));
});
test('unavailable intake stays disabled and can retry on reopen',async()=>{
 const p=popupFixture({available:false});p.click();await new Promise(setImmediate);
 assert.equal(p.attachCount,0);assert.equal(p.button.disabled,true);assert.match(p.notice.textContent,/temporarily unavailable/);
 p.events.closeClick();p.click();await new Promise(setImmediate);assert.equal(p.configCalls,2);
});
test('compact form shows email and website immediately with desktop illustration separate',async()=>{
 const html=await(await get('/community-02-understand-small-business-customers/')).text();
 assert.doesNotMatch(html,/<details class="ss-consultation-optional"/);
 assert.match(html,/<label>Email<input name="email" required type="email"/);
 assert.doesNotMatch(html,/Email \(optional\)/);
 assert.ok(html.indexOf('name="email"')<html.indexOf('name="message"'));
 assert.match(html,/<label>Website URL \(optional\)<input name="website"/);
 assert.match(html,/<textarea[^>]*rows="2"/);
 assert.match(html,/class="ss-consultation-image" aria-hidden="true"/);
 assert.doesNotMatch(html,/Tell us what you need and we will contact you\./);
 const css=await(await get('/assets/ss-consultation-popup-v4.css')).text();
 assert.match(css,/\.ss-consultation-image\{display:none\}/);
 assert.match(css,/@media\(min-width:760px\)/);
});
