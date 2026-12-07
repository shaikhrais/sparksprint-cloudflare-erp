import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/worker.mjs';
const origin='https://campaign.sparksprint.ca';
function db(schema){
  const sql=new DatabaseSync(':memory:');sql.exec(schema);
  return {sql, prepare(q){return {bind(...v){return {
    run:async()=>({meta:{changes:sql.prepare(q).run(...v).changes}}),
    first:async()=>sql.prepare(q).get(...v),
    all:async()=>({results:sql.prepare(q).all(...v)})
  }}}},async batch(qs){sql.exec('BEGIN');try{for(const q of qs)await q.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}};
}
const rateSchema='CREATE TABLE campaign_rate (fingerprint TEXT NOT NULL, window_start INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY(fingerprint,window_start));';
const crmSchema="CREATE TABLE suite_records (id TEXT PRIMARY KEY,module TEXT NOT NULL,data TEXT NOT NULL,status TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,created_by TEXT NOT NULL,updated_by TEXT NOT NULL);CREATE TABLE suite_activity (id TEXT PRIMARY KEY,actor TEXT NOT NULL,module TEXT NOT NULL,record_id TEXT NOT NULL,action TEXT NOT NULL CHECK(action IN ('create','update')),revision INTEGER NOT NULL,occurred_at TEXT NOT NULL);";
const fixture={type:'free_audit',fields:{name:'TEST ONLY - Local replica',phone:'+12895550100',email:'qa@example.invalid',website:'https://example.invalid',message:'Synthetic replica test',permission:true}};
const post=(id,body=fixture)=>new Request(origin+'/api/public/inquiries',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Idempotency-Key':id,'CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(body)});
test('Production build: full web request creates one CRM lead, linked workflow and two audit entries on isolated schema replica',async()=>{
 const rate=db(rateSchema),crm=db(crmSchema),e={DB:rate,CRM_DB:crm,QA_MODE:'false',LIVE_INTAKE_ENABLED:'true',TRACKING_ENABLED:'false',SITE_ORIGIN:origin,ADMIN_SECRET:'A'.repeat(40),RATE_LIMIT_SALT:'B'.repeat(40)};
 const id=crypto.randomUUID(),r=await worker.fetch(post(id),e);assert.equal(r.status,201);const receipt=await r.json();assert.equal(receipt.status,'SAVED');assert.equal(receipt.reference,'SS-'+id);
 const repeat=await worker.fetch(post(id),e);assert.equal(repeat.status,201);assert.deepEqual(await repeat.json(),receipt);
 const rows=crm.sql.prepare('select id,module,status,data from suite_records').all();assert.equal(rows.length,2);const lead=rows.find(x=>x.module==='leads'),follow=rows.find(x=>x.module==='workflows');assert.equal(lead.status,'new');assert.equal(follow.status,'open');assert.equal(JSON.parse(lead.data).marketingConsent,false);assert.equal(JSON.parse(follow.data).sourceRecordId,lead.id);assert.equal(crm.sql.prepare('select count(*) n from suite_activity').get().n,2);assert.equal((await (await worker.fetch(new Request(origin+'/api/config'),e)).json()).pixelId,null);
 const off=await worker.fetch(post(crypto.randomUUID()),{...e,LIVE_INTAKE_ENABLED:'false'});assert.equal(off.status,503);assert.equal(crm.sql.prepare('select count(*) n from suite_records').get().n,2);rate.sql.close();crm.sql.close();
});
test('Valid offer ID persists with confirmed CRM inquiry; unknown offer fails closed',async()=>{
 const rate=db(rateSchema),crm=db(crmSchema),e={DB:rate,CRM_DB:crm,QA_MODE:'false',LIVE_INTAKE_ENABLED:'true',TRACKING_ENABLED:'false',SITE_ORIGIN:origin,ADMIN_SECRET:'A'.repeat(40),RATE_LIMIT_SALT:'B'.repeat(40)};
 const request={type:'service_inquiry',offerId:'local-seo-hamilton',fields:{...fixture.fields,website:''}};
 const r=await worker.fetch(post(crypto.randomUUID(),request),e);assert.equal(r.status,201);
 const lead=JSON.parse(crm.sql.prepare("select data from suite_records where module='leads'").get().data);assert.equal(JSON.parse(lead.notes).offerId,'local-seo-hamilton');assert.equal(lead.marketingConsent,false);
 assert.equal((await worker.fetch(post(crypto.randomUUID(),{...request,offerId:'invalid'}),e)).status,400);
 assert.equal(crm.sql.prepare("select count(*) n from suite_records").get().n,2);
 rate.sql.close();crm.sql.close();
});
