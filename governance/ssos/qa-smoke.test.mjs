import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createAuthorizer,createAudit} from './identity.mjs';
import {createReportingApi} from './reporting-api.mjs';
import {createStore} from './sqlite-store.mjs';
import {createScheduler} from './scheduler.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
test('schema and default deny composition',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec(read('schema.sql'));db.exec(read('corrective-action.sql'));
 const authorize=createAuthorizer(db),audit=createAudit(db),store=createStore(db);
 const actor={id:'qa-agent',role:'executor'};
 const scheduler=createScheduler(db,{authorize});
 assert.throws(()=>scheduler.create({workflowId:'WF-QA',occurrenceId:'once',actor}));
 assert.throws(()=>store.loadRun('missing'));
 const api=createReportingApi({authenticate:async()=>actor,authorize,audit,loadInventory:async()=>{throw Error('must not read')},loadRuns:async()=>{throw Error('must not read')}});
 const response=await api(new Request('https://qa.invalid/api/ssos/performance'));
 assert.equal(response.status,403);
 assert.equal(db.prepare('SELECT count(*) AS n FROM ssos_audit').get().n,1);
 assert.throws(()=>db.exec('DELETE FROM ssos_audit'));
 }finally{db.close();}
});
test('inventory renders only with authorized fixture',async()=>{
 const inventory={registry:JSON.parse(read('registry.json')),protocols:JSON.parse(read('protocols.json')),processes:JSON.parse(read('process-library.json')),businessWorkflows:JSON.parse(read('business-workflows.json')),aiWorkflows:JSON.parse(read('ai-workflows.json'))};
 const api=createReportingApi({authenticate:async()=>({id:'qa'}),authorize:({resource})=>({allowed:true,resource}),audit:()=>{},loadInventory:()=>inventory,loadRuns:()=>[]});
 const response=await api(new Request('https://qa.invalid/ssos'));
 assert.equal(response.status,200);assert.match(await response.text(),/Procedures Manager/);
 const metrics=await api(new Request('https://qa.invalid/api/ssos/performance'));
 assert.equal((await metrics.json()).verifiedCompletionRate,null);
});
