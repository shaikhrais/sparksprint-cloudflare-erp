import {test} from 'node:test';import assert from 'node:assert/strict';import {createMetaPixel} from '../src/meta-pixel.mjs';
const origin='https://campaign.sparksprint.ca', pixelId='123456789012345';
function mock(hash='',search=''){ const map=new Map(); const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};const loaded=[];const win={location:{origin,pathname:'/',hash,search,reload(){}},localStorage:storage,sessionStorage:storage};const doc={createElement:()=>({}),head:{appendChild:s=>loaded.push(s)}};return{win,doc,loaded};}
test('CTA fragment permits only consented PageView and saved Lead once',()=>{const {win,doc,loaded}=mock('#request');const t=createMetaPixel({win,doc,pixelId,origin});assert.equal(loaded.length,0);t.choose('granted');assert.equal(loaded.length,1);assert.equal(t.recordSaved({type:'free_audit',conversionId:'cv_'+'a'.repeat(32)}),true);assert.equal(t.recordSaved({type:'free_audit',conversionId:'cv_'+'a'.repeat(32)}),false);assert.equal(win.fbq.queue.filter(x=>x[2]==='Lead').length,1)});
test('unapproved fragment and query remain excluded to avoid accidental disclosure',()=>{for(const [hash,search] of [['#other',''],['','?email=example%40example.invalid']]){const{win,doc,loaded}=mock(hash,search);const t=createMetaPixel({win,doc,pixelId,origin});t.choose('granted');assert.equal(loaded.length,0);assert.equal(t.recordSaved({type:'free_audit',conversionId:'cv_'+'a'.repeat(32)}),false)}});
test('approved Meta click attribution works only after consent',()=>{const {win,doc,loaded}=mock('#request','?fbclid=AbCdEf1234567890&utm_source=facebook&utm_medium=paid_social&utm_campaign=free_website_assessment');const t=createMetaPixel({win,doc,pixelId,origin});assert.equal(loaded.length,0);t.choose('granted');assert.equal(loaded.length,1);assert.equal(t.recordSaved({type:'free_audit',conversionId:'cv_'+'b'.repeat(32)}),true)});

test('sample preview anchor preserves consented conversion eligibility',()=>{const {win,doc}=mock('#sample');const t=createMetaPixel({win,doc,pixelId,origin});assert.equal(t.loaded,false);t.choose('granted');assert.equal(t.recordSaved({type:'free_audit',conversionId:'cv_'+'c'.repeat(32)}),true)});
test('Offer PageView and confirmed Lead require consent and use only allowlisted offer label',()=>{
 const {win,doc,loaded}=mock('#request');win.location.pathname='/offers/local-seo-hamilton/';
 const t=createMetaPixel({win,doc,pixelId,origin});assert.equal(loaded.length,0);assert.equal(t.recordSaved({type:'service_inquiry',conversionId:'cv_'+'d'.repeat(32),offerId:'local-seo-hamilton'}),false);
 t.choose('granted');assert.equal(loaded.length,1);
 assert.equal(t.recordSaved({type:'service_inquiry',conversionId:'cv_'+'d'.repeat(32),offerId:'local-seo-hamilton'}),true);
 const lead=win.fbq.queue.find(x=>x[2]==='Lead');assert.deepEqual(lead[3],{content_name:'local-seo-hamilton'});
});
