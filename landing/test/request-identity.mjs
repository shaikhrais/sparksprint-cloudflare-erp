import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import published from '../dist/published-worker.mjs';
import standalone from '../dist/worker.mjs';
import {saveErpInquiry} from '../src/erp-adapter.mjs';

function db(schema){
 const sql=new DatabaseSync(':memory:');sql.exec(schema);
 return {sql,prepare(q){return {bind(...v){return {
  run:()=>({meta:{changes:sql.prepare(q).run(...v).changes}}),
  first:()=>sql.prepare(q).get(...v),all:()=>({results:sql.prepare(q).all(...v)})
 }}}},async batch(qs){sql.exec('BEGIN');try{for(const q of qs)q.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}};
}
const legacyOrigin='https://campaign.sparksprint.ca';
const wrappers=[
 {name:'published mounted',worker:published,origin:'https://sparksprint.ca',endpoint:'/offers/assets/api/public/inquiries'},
 {name:'standalone',worker:standalone,origin:legacyOrigin,endpoint:'/api/public/inquiries'},
];
const rateSchema='CREATE TABLE campaign_rate(fingerprint TEXT NOT NULL,window_start INTEGER NOT NULL,hits INTEGER NOT NULL,PRIMARY KEY(fingerprint,window_start))';
const crmSchema="CREATE TABLE suite_records(id TEXT PRIMARY KEY,module TEXT NOT NULL,data TEXT NOT NULL,status TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,created_by TEXT NOT NULL,updated_by TEXT NOT NULL);CREATE TABLE suite_activity(id TEXT PRIMARY KEY,actor TEXT NOT NULL,module TEXT NOT NULL,record_id TEXT NOT NULL,action TEXT NOT NULL CHECK(action IN ('create','update')),revision INTEGER NOT NULL,occurred_at TEXT NOT NULL)";
const qaSchema=readFileSync(new URL('../migrations/0001_campaign.sql',import.meta.url),'utf8');
const id='a0c7c130-1012-4a16-9e52-1a90cef92e50',stamp='2026-01-01';
const body={type:'consultation',fields:{name:'QA Fixture',phone:'+12895550100',email:'qa@example.invalid',website:'',message:'Synthetic',permission:true}};
const qaBody={type:'free_audit',fields:{name:'QA Test Caller',phone:'+12895550100',email:'qa@example.invalid',website:'https://example.invalid',message:'Synthetic campaign test',permission:true}};
const common={SITE_ORIGIN:legacyOrigin,ADMIN_SECRET:'A'.repeat(40),RATE_LIMIT_SALT:'B'.repeat(40)};
const post=(w,key,payload)=>new Request(w.origin+w.endpoint,{method:'POST',headers:{Origin:w.origin,'Content-Type':'application/json','Idempotency-Key':key,'CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify(payload)});
const snapshot=d=>({records:d.sql.prepare('SELECT * FROM suite_records ORDER BY id').all(),audit:d.sql.prepare('SELECT * FROM suite_activity ORDER BY id').all()});

for(const w of wrappers){
 test(w.name+' Worker: one logical UUID maps to exactly one CRM pair and one conversion',async()=>{
  const rate=db(rateSchema),crm=db(crmSchema),env={...common,DB:rate,CRM_DB:crm,LIVE_INTAKE_ENABLED:'true'};
  try{
   const [a,b]=await Promise.all([w.worker.fetch(post(w,id.toUpperCase(),body),env,{}),w.worker.fetch(post(w,id,body),env,{})]);
   assert.deepEqual([a.status,b.status],[201,201]);
   const receipts=await Promise.all([a.json(),b.json()]);
   assert.deepEqual(receipts[0],receipts[1]);
   assert.deepEqual(receipts[0],{status:'SAVED',reference:'SS-'+id,conversionId:'cv_'+id.replaceAll('-','')});
   const prior=snapshot(crm);
   assert.deepEqual(prior.records.map(r=>r.id),['campaign-'+id,'campaign-'+id+'-followup']);
   assert.equal(prior.audit.length,2);
   const lead=JSON.parse(prior.records.find(r=>r.module==='leads').data);
   assert.equal(lead.marketingConsent,false);assert.equal(lead.contactPermission,true);assert.equal(lead.test,false);
   const conflict=await w.worker.fetch(post(w,id.toUpperCase(),{...body,fields:{...body.fields,name:'Changed'}}),env,{});
   assert.equal(conflict.status,409);assert.deepEqual(snapshot(crm),prior);
  }finally{rate.sql.close();crm.sql.close()}
 });
 test(w.name+' Worker: pre-existing alternate-case lead, workflow or audit reserves identity without writes',async()=>{
  for(const kind of ['lead','workflow','audit']){
   const rate=db(rateSchema),crm=db(crmSchema),env={...common,DB:rate,CRM_DB:crm,LIVE_INTAKE_ENABLED:'true'};
   try{
    const legacy='campaign-'+id.toUpperCase(),lead=kind==='lead',recordId=lead?legacy:legacy+'-followup';
    if(kind==='audit')crm.sql.prepare('INSERT INTO suite_activity VALUES(?,?,?,?,?,1,?)').run(recordId+'-created','campaign_web','workflows',recordId,'create',stamp);
    else crm.sql.prepare('INSERT INTO suite_records VALUES(?,?,?,?,1,?,?,?,?)').run(recordId,lead?'leads':'workflows','{}',lead?'new':'open',stamp,stamp,'campaign_web','campaign_web');
    const prior=snapshot(crm);
    for(const key of [id,id.toUpperCase()])assert.equal((await w.worker.fetch(post(w,key,body),env,{})).status,409);
    assert.deepEqual(snapshot(crm),prior);
   }finally{rate.sql.close();crm.sql.close()}
  }
 });
 test(w.name+' QA Worker: canonical replay produces one synthetic followup; legacy case collision is denied',async()=>{
  const qa=db(qaSchema),env={...common,DB:qa,QA_MODE:'true'},legacyId='b0c7c130-1012-4a16-9e52-1a90cef92e50';
  try{
   const [a,b]=await Promise.all([w.worker.fetch(post(w,id,qaBody),env,{}),w.worker.fetch(post(w,id.toUpperCase(),qaBody),env,{})]);
   assert.deepEqual([a.status,b.status],[201,201]);assert.deepEqual(await a.json(),await b.json());
   assert.equal(qa.sql.prepare('SELECT request_id FROM campaign_inquiries').get().request_id,id);
   assert.equal(qa.sql.prepare('SELECT COUNT(*) AS n FROM campaign_followups').get().n,1);
   qa.sql.prepare('INSERT INTO campaign_inquiries(request_id,reference,conversion_id,received_at,inquiry_type,name,phone,email,website,message,callback_permission,marketing_consent,test,payload) VALUES(?,?,?,?,?,?,?,?,?,?,1,0,1,?)').run(legacyId.toUpperCase(),'SS-legacy-qa','cv_'+'a'.repeat(32),stamp,'free_audit',qaBody.fields.name,qaBody.fields.phone,qaBody.fields.email,qaBody.fields.website,qaBody.fields.message,'{}');
   const prior=qa.sql.prepare('SELECT * FROM campaign_inquiries ORDER BY request_id').all(),followups=qa.sql.prepare('SELECT * FROM campaign_followups ORDER BY id').all();
   for(const key of [legacyId,legacyId.toUpperCase()])assert.equal((await w.worker.fetch(post(w,key,qaBody),env,{})).status,409);
   assert.deepEqual(qa.sql.prepare('SELECT * FROM campaign_inquiries ORDER BY request_id').all(),prior);
   assert.deepEqual(qa.sql.prepare('SELECT * FROM campaign_followups ORDER BY id').all(),followups);
  }finally{qa.sql.close()}
 });
}
test('direct ERP adapter independently canonicalizes incoming UUIDs',async()=>{
 const crm=db(crmSchema);
 try{
  const a=await saveErpInquiry(crm,{requestId:id.toUpperCase(),...body}),b=await saveErpInquiry(crm,{requestId:id,...body});
  assert.deepEqual(a,b);assert.equal(a.reference,'SS-'+id);assert.equal(snapshot(crm).records.length,2);assert.equal(snapshot(crm).audit.length,2);
 }finally{crm.sql.close()}
});
