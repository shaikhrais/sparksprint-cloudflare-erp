import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
const migrations=new URL('../migrations/',import.meta.url);
function fixtureEnv({beforeAudit=false}={}){
 const sqlite=new DatabaseSync(':memory:');
 for(const file of readdirSync(migrations).filter(x=>x.endsWith('.sql')&&(!beforeAudit||!x.startsWith('0005'))).sort())sqlite.exec(readFileSync(new URL(file,migrations),'utf8'));
 const DB={prepare(sql){const st=sqlite.prepare(sql);const wrap=(args=[])=>({bind:(...v)=>wrap(v),run:async()=>({meta:{changes:st.run(...args).changes}}),first:async()=>st.get(...args),all:async()=>({results:st.all(...args)})});return wrap()}};
 return {sqlite,DB,ADMIN_SECRET:'a'.repeat(40),VAPI_SECRET:'b'.repeat(40)};
}
const fixture={consent:true,callerName:'QA Test Caller',inquiryType:'new_service',inquirySummary:'Synthetic QA inquiry',callbackPermission:false};
const send=(env,path,method='GET',body,requestId,auth=true)=>worker.fetch(new Request('https://qa.example.invalid'+path,{method,headers:{...(auth?{'Authorization':'Bearer '+env.ADMIN_SECRET}:{}),...(requestId?{'Idempotency-Key':requestId}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}),env);
test('idempotency retries return original reference only for equivalent canonical payload',async()=>{
 const env=fixtureEnv();
 const first=await send(env,'/api/inquiries','POST',fixture,'fixture-replay');assert.equal(first.status,201);
 const original=(await first.json()).row;
 const repeat=await send(env,'/api/inquiries','POST',{...fixture,urgency:'unknown'},'fixture-replay');
 assert.equal(repeat.status,201);assert.equal((await repeat.json()).row.id,original.id);
 const conflict=await send(env,'/api/inquiries','POST',{...fixture,inquiryType:'quote_pricing'},'fixture-replay');
 assert.equal(conflict.status,409);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiries').get().n,1);
});
test('unknown status target, malformed and unknown status fields cannot be reported as success',async()=>{
 const env=fixtureEnv();
 assert.equal((await send(env,'/api/inquiries/missing','PATCH',{status:'resolved',expectedRevision:1})).status,404);
 const first=await send(env,'/api/inquiries','POST',fixture,'fixture-status');const id=(await first.json()).row.id;
 const detail=await(await send(env,'/api/inquiries/'+id)).json();
 assert.equal((await send(env,'/api/inquiries/'+id,'PATCH',{status:'resolved',expectedRevision:detail.revision,actor:'spoof'})).status,400);
 assert.equal((await send(env,'/api/inquiries/'+id,'PATCH',{status:'resolved'})).status,400);
 assert.equal((await send(env,'/api/inquiries/'+id+'/unknown','PATCH',{status:'resolved'})).status,404);
});
test('audit and OpenAPI contracts are protected and reachable',async()=>{
 const env=fixtureEnv();
 assert.equal((await send(env,'/api/audit','GET',undefined,undefined,false)).status,401);
 const a=await send(env,'/api/audit');assert.equal(a.status,200);assert.deepEqual((await a.json()).rows,[]);
 const o=await send(env,'/api/openapi');assert.equal(o.status,200);const doc=await o.json();assert.ok(doc.paths['/api/audit']);
});
const assistant='00000000-0000-4000-8000-000000000002';
const envelope=(input,call='call-audit',toolId='tool-audit',id=assistant)=>({message:{type:'tool-calls',assistant:{id},call:{id:call},toolCallList:[{id:toolId,function:{name:'sparksprint_save_inquiry_v3',arguments:input}}]}});
const vapiRequest=(env,input)=>worker.fetch(new Request('https://qa.example.invalid/vapi',{method:'POST',headers:{'X-Vapi-Secret':env.VAPI_SECRET},body:JSON.stringify(input)}),env);
const callbackFixture={...fixture,callbackPermission:true,numberConfirmed:true,preferredCallbackNumber:'+12895550100'};
const settings={ownerEmail:'fixture@example.invalid',ownerWhatsapp:'+12895550100',emailRequested:true,ownerWhatsappRequested:true,clientWhatsappRequested:false};
function validate(value,schema,doc,label='payload'){
 if(schema.$ref)return validate(value,doc.components.schemas[schema.$ref.split('/').at(-1)],doc,label);
 if(Object.hasOwn(schema,'const'))assert.deepEqual(value,schema.const,label);
 if(schema.enum)assert.ok(schema.enum.includes(value),label+' enum');
 if(schema.anyOf){assert.ok(schema.anyOf.some(x=>{try{validate(value,x,doc,label);return true}catch{return false}}),label+' anyOf');return;}
 if(schema.type){
  const types=Array.isArray(schema.type)?schema.type:[schema.type];
  const type=value===null?'null':Array.isArray(value)?'array':typeof value;
  assert.ok(types.includes(type)||(types.includes('integer')&&Number.isInteger(value)),label+' type '+type);
 }
 if(value!==null&&typeof value==='object'&&!Array.isArray(value)){
  for(const key of schema.required||[])assert.ok(Object.hasOwn(value,key),label+' required '+key);
  for(const [key,child] of Object.entries(value)){if(schema.properties?.[key])validate(child,schema.properties[key],doc,label+'.'+key);else assert.notEqual(schema.additionalProperties,false,label+' unexpected '+key)}
 }
 if(Array.isArray(value)){if(schema.minItems!=null)assert.ok(value.length>=schema.minItems,label);if(schema.maxItems!=null)assert.ok(value.length<=schema.maxItems,label);if(schema.items)value.forEach((v,i)=>validate(v,schema.items,doc,label+'['+i+']'))}
 if(typeof value==='string'){if(schema.minLength!=null)assert.ok(value.length>=schema.minLength,label);if(schema.maxLength!=null)assert.ok(value.length<=schema.maxLength,label);}
 if(typeof value==='number'){if(schema.minimum!=null)assert.ok(value>=schema.minimum,label);if(schema.maximum!=null)assert.ok(value<=schema.maximum,label);}
}
test('all 17 OpenAPI operations execute on actual Worker and compose end-to-end with schema-conforming I/O',async()=>{
 const env=fixtureEnv();
 const doc=await (await send(env,'/api/openapi')).json();
 assert.equal(doc.openapi,'3.1.0');
 const seen=new Set();
 async function check(template,path,method='GET',input,requestId,status=200,isVapi=false,auth=true){
  const op=doc.paths[template]?.[method.toLowerCase()];assert.ok(op,method+' '+template);
  if(input!==undefined&&status<400&&op.requestBody)validate(input,op.requestBody.content['application/json'].schema,doc,'request '+op.operationId);
  const r=isVapi?await vapiRequest(env,input):await send(env,path,method,input,requestId,auth);
  assert.equal(r.status,status,op.operationId);assert.equal(r.headers.get('Cache-Control'),'no-store');
  const response=op.responses[String(status)];assert.ok(response,op.operationId+' undocumented response');
  const mime=Object.keys(response.content)[0];assert.ok(r.headers.get('Content-Type').startsWith(mime),mime);
  seen.add(op.operationId);const b=mime==='text/html'?await r.text():await r.json();validate(b,response.content[mime].schema,doc,'response '+op.operationId);
  return b;
 }
 const home=await check('/','/');assert.match(home,/Lifecycle audit/);assert.match(home,/Read API contract/);
 await check('/inquiries','/inquiries');assert.equal((await check('/health','/health')).configured,true);
 await check('/api/schema','/api/schema');await check('/api/openapi','/api/openapi');
 const inbound=await check('/vapi','/vapi','POST',envelope(callbackFixture),undefined,200,true);
 const accepted=JSON.parse(inbound.results[0].result);assert.equal(accepted.status,'SAVED_QA');assert.equal(accepted.confirmed,false);
 const manual=await check('/api/inquiries','/api/inquiries','POST',fixture,'manual-audit',201);
 assert.notEqual(manual.row.id,accepted.reference);
 assert.equal((await check('/api/inquiries','/api/inquiries?offset=0')).total,2);
 const path='/api/inquiries/'+manual.row.id;
 const detail=await check('/api/inquiries/{id}',path);assert.equal(detail.row.id,manual.row.id);
 assert.equal((await check('/api/inquiries/{id}',path,'PATCH',{status:'resolved',expectedRevision:detail.revision})).updated,1);
 await check('/api/inquiries/{id}',path,'PATCH',{status:'closed',expectedRevision:detail.revision},undefined,409);
 const follow='/api/inquiries/'+accepted.reference+'/followups';
 await check('/api/inquiries/{id}/followups',follow);
 const followRevision=(await check('/api/inquiries/{id}','/api/inquiries/'+accepted.reference)).revision;
 const one=await check('/api/inquiries/{id}/followups',follow,'POST',{outcome:'resolved',expectedRevision:followRevision},'follow-audit',201);
 const repeat=await check('/api/inquiries/{id}/followups',follow,'POST',{outcome:'resolved',expectedRevision:followRevision},'follow-audit',201);
 await check('/api/inquiries/{id}/followups',follow,'POST',{outcome:'reached',expectedRevision:followRevision},'stale-follow',409);
 assert.equal(one.row.id,repeat.row.id);
 assert.equal((await check('/api/dashboard','/api/dashboard')).summary.completed,2);
 assert.equal((await check('/api/reports','/api/reports')).total,2);
 const emptyPrefs=await check('/api/notification-settings','/api/notification-settings');assert.equal(emptyPrefs.revision,0);
 const savedPrefs=await check('/api/notification-settings','/api/notification-settings','PUT',{...settings,expectedRevision:emptyPrefs.revision});assert.equal(savedPrefs.deliveryEnabled,false);
 const unchanged=await check('/api/notification-settings','/api/notification-settings','PUT',{...settings,expectedRevision:savedPrefs.revision});assert.equal(unchanged.revision,savedPrefs.revision);assert.equal(unchanged.updatedAt,savedPrefs.updatedAt);
 const changed={...settings,ownerEmail:'changed@example.invalid',expectedRevision:savedPrefs.revision};
 await check('/api/notification-settings','/api/notification-settings','PUT',changed);
 await check('/api/notification-settings','/api/notification-settings','PUT',{...settings,expectedRevision:savedPrefs.revision},undefined,409);
 const audit=await check('/api/audit','/api/audit');
 assert.equal(audit.rows.filter(x=>x.action==='created').length,2);
 assert.equal(audit.rows.filter(x=>x.action==='status_changed').length,2);
 assert.equal(audit.rows.filter(x=>x.action==='followup_recorded').length,1);
 assert.equal(audit.rows.filter(x=>x.action==='settings_changed').length,2);
 const inboundAudit=audit.rows.filter(x=>x.entity_id===accepted.reference);
 assert.deepEqual(new Set(inboundAudit.map(x=>x.actor_scope)),new Set(['qa_vapi','qa_admin']));
 assert.equal(inboundAudit.find(x=>x.action==='followup_recorded').related_id,one.row.id);
 for(const value of ['QA Test Caller','Synthetic QA inquiry','+12895550100','fixture@example.invalid','changed@example.invalid','call-audit','tool-audit','manual-audit','follow-audit',env.ADMIN_SECRET,env.VAPI_SECRET])assert.ok(!JSON.stringify(audit).includes(value),value+' leaked');
 const first=await check('/api/audit','/api/audit?limit=2');assert.equal(first.rows.length,2);assert.notEqual(first.nextBefore,null);
 const second=await check('/api/audit','/api/audit?before='+first.nextBefore+'&limit=2');
 assert.ok(second.rows.every(x=>x.seq<first.nextBefore));
 const focused=await check('/api/audit','/api/audit?entityType=inquiry&entityId='+accepted.reference);
 assert.ok(focused.rows.every(x=>x.entity_id===accepted.reference));
 const declared=Object.values(doc.paths).flatMap(x=>Object.values(x)).map(x=>x.operationId).sort();
 assert.equal(declared.length,17);assert.deepEqual([...seen].sort(),declared);
 for(const [template,methods] of Object.entries(doc.paths))for(const [method,op] of Object.entries(methods)){
  if(!op.security.some(s=>Object.hasOwn(s,'AdminBearer')))continue;
  await check(template,template.replace('{id}',manual.row.id),method.toUpperCase(),undefined,undefined,401,false,false);
 }
});
test('historical baseline does not fabricate old actor or events; audit mutations are append-only',async()=>{
 const env=fixtureEnv({beforeAudit:true});
 const first=await send(env,'/api/inquiries','POST',fixture,'prior-record');const id=(await first.json()).row.id;
 // Legacy schema fixture: mimic an existing historical row before the audit migration.
 env.sqlite.prepare('UPDATE inquiries SET status=? WHERE id=?').run('in_progress',id);
 env.sqlite.exec(readFileSync(new URL('0005_inquiry_audit.sql',migrations),'utf8'));
 env.sqlite.exec(readFileSync(new URL('0005_inquiry_audit.sql',migrations),'utf8'));
 const audit=await (await send(env,'/api/audit')).json();
 assert.equal(audit.rows.length,1);assert.equal(audit.rows[0].action,'baseline');assert.equal(audit.rows[0].actor_scope,'migration_snapshot');assert.equal(audit.rows[0].status,'in_progress');
 assert.throws(()=>env.sqlite.exec("UPDATE inquiry_audit SET action='created'"),/append-only/);
 assert.throws(()=>env.sqlite.exec('DELETE FROM inquiry_audit'),/append-only/);
 const current=await(await send(env,'/api/inquiries/'+id)).json();
 const noOp=await send(env,'/api/inquiries/'+id,'PATCH',{status:'in_progress',expectedRevision:current.revision});
 assert.equal((await noOp.json()).updated,0);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) AS n FROM inquiry_audit').get().n,1);
});
test('status and follow-up audit failures roll back their writes and hide raw DB errors',async()=>{
 const env=fixtureEnv();
 const id=(await (await send(env,'/api/inquiries','POST',callbackFixture,'atomic-audit')).json()).row.id;
 const detail=await(await send(env,'/api/inquiries/'+id)).json();
 env.sqlite.exec("CREATE TRIGGER fixture_fail_audit BEFORE INSERT ON inquiry_audit WHEN NEW.action IN ('status_changed','followup_recorded') BEGIN SELECT RAISE(ABORT,'fixture-internal-db-marker'); END");
 for(const r of [await send(env,'/api/inquiries/'+id,'PATCH',{status:'resolved',expectedRevision:detail.revision}),await send(env,'/api/inquiries/'+id+'/followups','POST',{outcome:'resolved',expectedRevision:detail.revision},'atomic-followup')]){
  assert.equal(r.status,500);assert.ok(!(await r.text()).includes('fixture-internal-db-marker'));
 }
 assert.equal(env.sqlite.prepare('SELECT status FROM inquiries WHERE id=?').get(id).status,'pending');
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_followups').get().n,0);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_audit').get().n,1);
});
test('historical same callback-date replay succeeds while new past-date request fails',async()=>{
 const env=fixtureEnv();
 const currentDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format();
 const past='2020-01-01';const id=(await(await send(env,'/api/inquiries','POST',{...callbackFixture,preferredCallbackDate:currentDate},'historic')).json()).row.id;
 env.sqlite.prepare("UPDATE inquiries SET preferredCallbackDate=?, receivedAtUtc=? WHERE id=?").run(past,'2020-01-01T16:00:00.000Z',id);
 const replay=await send(env,'/api/inquiries','POST',{...callbackFixture,preferredCallbackDate:past},'historic');
 assert.equal(replay.status,201);assert.equal((await replay.json()).row.id,id);
 assert.equal((await send(env,'/api/inquiries','POST',{...callbackFixture,preferredCallbackDate:past},'new')).status,400);
});
test('malformed and wrong-scope webhooks, invalid filters/settings and unconfigured credentials fail closed',async()=>{
 const env=fixtureEnv();
 const malformed=await worker.fetch(new Request('https://qa.example.invalid/api/inquiries',{method:'POST',headers:{Authorization:'Bearer '+env.ADMIN_SECRET},body:'{"fixture-secret-marker":'}),env);
 assert.equal(malformed.status,400);assert.ok(!(await malformed.text()).includes('fixture-secret-marker'));
 const huge=await worker.fetch(new Request('https://qa.example.invalid/api/inquiries',{method:'POST',headers:{Authorization:'Bearer '+env.ADMIN_SECRET},body:'x'.repeat(32001)}),env);assert.equal(huge.status,413);
 for(const input of [envelope(fixture,'call','tool','toString'),envelope(fixture,'manual-qa'),{message:{type:'tool-calls',assistant:{id:assistant},call:{id:'call'},toolCallList:[null]}},{message:{type:'tool-calls',assistant:{id:assistant},call:{id:'call',assistantId:'00000000-0000-4000-8000-000000000001'},toolCallList:envelope(fixture).message.toolCallList}}]){
  assert.equal((await vapiRequest(env,input)).status,400);
 }
 const accepted=await vapiRequest(env,envelope(fixture));assert.equal(JSON.parse((await accepted.json()).results[0].result).status,'SAVED_QA');
 const replay=await vapiRequest(env,envelope({...fixture,inquiryType:'quote_pricing'}));assert.equal(JSON.parse((await replay.json()).results[0].result).status,'REJECTED');
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiries').get().n,1);
 for(const url of ['/api/inquiries?offset=-2','/api/inquiries?offset=2m','/api/inquiries?status=pending&status=resolved','/api/audit?limit=0','/api/audit?before=nonsense','/api/audit?entityId=anything'])assert.equal((await send(env,url)).status,400,url);
 assert.equal((await send(env,'/api/notification-settings','PUT',{...settings,ownerEmail:7,expectedRevision:0})).status,400);
 for(const bad of [{...env,ADMIN_SECRET:'short'},{...env,VAPI_SECRET:env.ADMIN_SECRET}]){
  assert.equal((await(await send(bad,'/health')).json()).configured,false);
  assert.equal((await send(bad,'/api/inquiries')).status,503);
 }
});

test('concurrent and stale status updates cannot overwrite reviewed history; fresh retry is explicit',async()=>{
 const env=fixtureEnv();
 const id=(await(await send(env,'/api/inquiries','POST',callbackFixture,'stale-qa')).json()).row.id;
 const path='/api/inquiries/'+id;
 const read=async()=>await(await send(env,path)).json();
 const a=await read(),b=await read();
 assert.equal(a.revision,b.revision);
 const writes=await Promise.all([send(env,path,'PATCH',{status:'closed',expectedRevision:a.revision}),send(env,path,'PATCH',{status:'resolved',expectedRevision:b.revision})]);
 assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
 const accepted=await read();assert.ok(['resolved','closed'].includes(accepted.row.status));assert.ok(accepted.revision>a.revision);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='status_changed'").get().n,1);
 // Return to the original state, but the first review remains stale (ABA).
 assert.equal((await send(env,path,'PATCH',{status:'pending',expectedRevision:accepted.revision})).status,200);
 const reopened=await read();assert.equal(reopened.row.status,'pending');
 assert.equal((await send(env,path,'PATCH',{status:'closed',expectedRevision:a.revision})).status,409);
 // Follow-up can advance history without changing the current status.
 assert.equal((await send(env,path+'/followups','POST',{outcome:'attempted',expectedRevision:reopened.revision},'attempt-one')).status,201);
 const progress=await read();assert.equal(progress.row.status,'in_progress');
 assert.equal((await send(env,path+'/followups','POST',{outcome:'no_answer',expectedRevision:progress.revision},'attempt-two')).status,201);
 const second=await read();assert.equal(second.row.status,'in_progress');assert.ok(second.revision>progress.revision);
 assert.equal((await send(env,path,'PATCH',{status:'resolved',expectedRevision:progress.revision})).status,409);
 assert.equal((await read()).row.status,'in_progress');
 assert.equal((await send(env,path,'PATCH',{status:'resolved',expectedRevision:second.revision})).status,200);
 const final=await read();assert.equal(final.row.status,'resolved');
 assert.equal((await(await send(env,path,'PATCH',{status:'resolved',expectedRevision:final.revision})).json()).updated,0);
 assert.equal((await read()).revision,final.revision);
});
test('atomic revision compare rejects a second staff write inserted between read and update',async()=>{
 const env=fixtureEnv();
 const id=(await(await send(env,'/api/inquiries','POST',fixture,'race-qa')).json()).row.id,path='/api/inquiries/'+id;
 const detail=await(await send(env,path)).json();
 const origPrepare=env.DB.prepare;let intervened=false;
 env.DB.prepare=sql=>{
  const actual=origPrepare(sql);
  if(!sql.startsWith('UPDATE inquiries SET status='))return actual;
  const bind=actual.bind;return {...actual,bind:(...args)=>{
   const stmt=bind(...args);return {...stmt,run:async()=>{
    if(!intervened){intervened=true;const winner=await send(env,path,'PATCH',{status:'closed',expectedRevision:detail.revision});assert.equal(winner.status,200)}
    return stmt.run();
   }};
  }};
 };
 const loser=await send(env,path,'PATCH',{status:'resolved',expectedRevision:detail.revision});
 assert.equal(intervened,true);assert.equal(loser.status,409);
 assert.equal((await(await send(env,path)).json()).row.status,'closed');
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='status_changed'").get().n,1);
});

test('follow-up revision CAS: distinct keys conflict, same-key replay never appends, fresh review permits progress',async()=>{
 const env=fixtureEnv();
 const id=(await(await send(env,'/api/inquiries','POST',callbackFixture,'review-race')).json()).row.id,path='/api/inquiries/'+id;
 const read=async()=>await(await send(env,path)).json(),follow=path+'/followups';
 const detail=await read(),revision=detail.revision;
 const a={outcome:'no_answer',expectedRevision:revision},b={outcome:'attempted',expectedRevision:revision};
 assert.equal((await send(env,follow,'POST',{outcome:'no_answer'},'missing-revision')).status,400);
 const results=await Promise.all([send(env,follow,'POST',a,'review-a'),send(env,follow,'POST',b,'review-b')]);
 assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
 const winner=results[0].status===201?0:1,key=winner===0?'review-a':'review-b',body=winner===0?a:b,loser=winner===0?b:a;
 const saved=(await results[winner].json()).row;
 const replay=await send(env,follow,'POST',body,key);
 assert.equal(replay.status,201);assert.equal((await replay.json()).row.id,saved.id);
 assert.equal((await send(env,follow,'POST',{...body,outcome:'resolved'},key)).status,400);
 assert.equal((await send(env,follow,'POST',loser,'new-stale-key')).status,409);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_followups').get().n,1);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='followup_recorded'").get().n,1);
 const fresh=await read();assert.equal(fresh.row.status,'in_progress');
 const next={outcome:'resolved',expectedRevision:fresh.revision};
 const same=await Promise.all([send(env,follow,'POST',next,'review-final'),send(env,follow,'POST',next,'review-final')]);
 assert.deepEqual(same.map(r=>r.status),[201,201]);assert.equal((await same[0].json()).row.id,(await same[1].json()).row.id);
 assert.equal((await read()).row.status,'resolved');
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_followups').get().n,2);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='followup_recorded'").get().n,2);
 // Exact old receipt is safe after closure and does not reopen or create audit.
 assert.equal((await send(env,follow,'POST',body,key)).status,201);
 assert.equal((await read()).row.status,'resolved');
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_followups').get().n,2);
});
test('follow-up insert rechecks audit revision after a competing write during read/insert window',async()=>{
 const env=fixtureEnv();
 const id=(await(await send(env,'/api/inquiries','POST',callbackFixture,'followup-insert-race')).json()).row.id,path='/api/inquiries/'+id;
 const detail=await(await send(env,path)).json();
 const orig=env.DB.prepare;let intervened=false;
 env.DB.prepare=sql=>{
  const actual=orig(sql);
  if(!sql.startsWith('INSERT INTO inquiry_followups'))return actual;
  const bind=actual.bind;return {...actual,bind:(...args)=>{
   const stmt=bind(...args);return {...stmt,run:async()=>{
    if(!intervened){intervened=true;const winner=await send(env,path,'PATCH',{status:'in_progress',expectedRevision:detail.revision});assert.equal(winner.status,200)}
    return stmt.run();
   }};
  }};
 };
 assert.equal((await send(env,path+'/followups','POST',{outcome:'attempted',expectedRevision:detail.revision},'stale-after-read')).status,409);
 assert.equal(intervened,true);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM inquiry_followups').get().n,0);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='followup_recorded'").get().n,0);
});

test('notification preference CAS rejects stale tabs and concurrent creation, keeps delivery and no-op audit stable',async()=>{
 const env=fixtureEnv(),path='/api/notification-settings';
 const read=async()=>await(await send(env,path)).json();
 const a=await read(),b=await read();assert.equal(a.revision,0);assert.equal(b.revision,0);
 assert.equal(a.deliveryEnabled,false);assert.equal(a.updatedAt,null);
 assert.equal((await send(env,path,'PUT',settings)).status,400);
 const inputs=[{...settings,expectedRevision:a.revision},{...settings,ownerEmail:'second@example.invalid',expectedRevision:b.revision}];
 const creations=await Promise.all(inputs.map(input=>send(env,path,'PUT',input)));
 assert.deepEqual(creations.map(r=>r.status).sort(),[200,409]);
 const winner=await read(),revision=winner.revision;assert.ok(revision>0);assert.equal(winner.deliveryEnabled,false);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='settings_changed'").get().n,1);
 const {updatedAt}=winner;const current={...settings,ownerEmail:winner.ownerEmail,expectedRevision:revision};
 const noOp=await send(env,path,'PUT',current);assert.equal(noOp.status,200);const same=await noOp.json();assert.equal(same.updatedAt,updatedAt);assert.equal(same.revision,revision);
 const next=await send(env,path,'PUT',{...current,emailRequested:false,ownerEmail:'third@example.invalid'});assert.equal(next.status,200);
 const stale=await send(env,path,'PUT',{...current,clientWhatsappRequested:true});assert.equal(stale.status,409);
 const after=await read();assert.equal(after.ownerEmail,'third@example.invalid');assert.equal(after.emailRequested,false);assert.equal(after.clientWhatsappRequested,false);assert.equal(after.deliveryEnabled,false);assert.ok(after.revision>revision);
 assert.equal(env.sqlite.prepare("SELECT COUNT(*) n FROM inquiry_audit WHERE action='settings_changed'").get().n,2);
 // A current explicit fresh review is allowed; no provider action can be enabled.
 assert.equal((await send(env,path,'PUT',{...current,expectedRevision:after.revision,deliveryEnabled:true})).status,400);
 const fresh=await send(env,path,'PUT',{...settings,ownerEmail:after.ownerEmail,emailRequested:after.emailRequested,clientWhatsappRequested:true,expectedRevision:after.revision});
 assert.equal(fresh.status,200);assert.equal((await fresh.json()).deliveryEnabled,false);
});
test('notification settings audit write failure rolls back the revision and private preference mutation',async()=>{
 const env=fixtureEnv(),path='/api/notification-settings';
 const before=await(await send(env,path)).json();
 env.sqlite.exec("CREATE TRIGGER notification_fail BEFORE INSERT ON inquiry_audit WHEN NEW.action='settings_changed' BEGIN SELECT RAISE(ABORT,'fixture-settings-error'); END");
 const r=await send(env,path,'PUT',{...settings,expectedRevision:before.revision});assert.equal(r.status,500);assert.ok(!(await r.text()).includes('fixture-settings-error'));
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM notification_settings').get().n,0);
 assert.deepEqual(await(await send(env,path)).json(),before);
});
