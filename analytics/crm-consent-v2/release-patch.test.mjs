import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {patchPublic,patchCampaign} from './release-patch.mjs';
const paths=['/book-a-marketing-consultation/','/contact-us/','/free-website-seo-audit/','/service-enquiry/'];
const oldDisclosure='Existing WordPress policy reproduced below for reference. This preview uses no optional trackers except on the dedicated opt-in Meta QA page. No checkout, account or forms are active.';
const originalModule="import {attachInquiryForm} from '/offers/assets/form.mjs';\nconst form=document.querySelector('form');attachInquiryForm({form,origin:location.origin});";
const assets=Object.fromEntries(paths.map(p=>[p,['<meta http-equiv="Content-Security-Policy" content="default-src \'self\'"><script type="module" src="/assets/inquiry.mjs"></script>','text/html']]));
assets['/cookie-policy/']=['<p>'+oldDisclosure+'</p>','text/html'];
assets['/assets/inquiry.mjs']=[originalModule,'application/javascript'];
const consent="(function(){const id='G-TEST123',key='ss-analytics-consent-v1',ttl=180*86400000;function choice(){const v={at:Date.now()};return Date.now()-v.at<ttl?'allow':null}function clearGA(){}function enable(){const s=document.createElement('script');}if(choice()==='allow')enable();else{window['ga-disable-'+id]=true;b.hidden=false}})();";
const fixture='const WEBSITE_ASSETS='+JSON.stringify(assets)+';\nfunction withApprovedConsentTracking(worker){const code='+JSON.stringify(consent)+',css="";return worker;}\nfunction withEditorialContent(a){return a;}\nfunction withVisibleCardEntry(w){return w;}\nfunction makeWebsiteWorker(a){return {async fetch(r){const p=new URL(r.url).pathname;const v=a[p];if(!v)return new Response(null,{status:404});return new Response(v[0],{headers:{"content-type":v[1]}})}};}\nexport default withApprovedConsentTracking(withVisibleCardEntry(makeWebsiteWorker(withEditorialContent(WEBSITE_ASSETS))));\n';
const campaignFixture='const campaignWorker={async fetch(){return Response.json({status:"PENDING"},{status:200})},scheduled(){}};function mountCampaign(w){return w;}\nexport default mountCampaign(campaignWorker);';
async function moduleFrom(source){return import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))}
test('public patch preserves form CSP, adds module and consent disclosure',async()=>{
 const patched=patchPublic(fixture);assert.equal(patched.measurementId,'G-TEST123');
 const {default:worker}=await moduleFrom(patched.source);
 for(const p of paths){const html=await (await worker.fetch(new Request('https://sparksprint.ca'+p))).text();assert.ok(html.includes("default-src 'self'"));assert.ok(html.includes('/assets/ss-inquiry-v2.mjs'))}
 const policy=await(await worker.fetch(new Request('https://sparksprint.ca/cookie-policy/'))).text();assert.ok(policy.includes('Optional server-side inquiry measurement'));assert.ok(!policy.includes(oldDisclosure));
 const form=await(await worker.fetch(new Request('https://sparksprint.ca/assets/ss-inquiry-v2.mjs'))).text();assert.ok(form.includes('fetcher:leadFetch'));assert.ok(form.includes("ss-analytics-consent-v2"));
 const js=await(await worker.fetch(new Request('https://sparksprint.ca/assets/ss-analytics-consent-v2.js'))).text();assert.ok(js.includes('saveCtx'));assert.ok(js.includes('ss-ga-context-v2'));new Function(js);
});
test('campaign patch inlines verified public measurement ID; preserves baseline response, no secret or deployment',async()=>{
 const relay=await fs.readFile(new URL('./relay.mjs',import.meta.url),'utf8');
 const patched=patchCampaign(campaignFixture,relay,'G-TEST123');assert.ok(patched.includes('G-TEST123'));assert.ok(!patched.includes('dummy'));
 const {default:worker}=await moduleFrom(patched);
 const resp=await worker.fetch(new Request('https://sparksprint.ca/'),{},{});assert.equal(resp.status,200);assert.equal((await resp.json()).status,'PENDING');assert.equal(typeof worker.scheduled,'function');
});
test('reject unfamiliar or already patched baselines and malformed measurement identifier',async()=>{
 const relay=await fs.readFile(new URL('./relay.mjs',import.meta.url),'utf8');
 assert.throws(()=>patchPublic('bad'),/Unexpected/);assert.throws(()=>patchPublic(patchPublic(fixture).source));assert.throws(()=>patchCampaign(campaignFixture,relay,'secret-key'));assert.throws(()=>patchCampaign('not baseline',relay,'G-TEST123'));
});
