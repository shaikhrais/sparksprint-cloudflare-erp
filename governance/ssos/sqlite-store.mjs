// Node SQLite synchronous adapter for isolated QA only. Not a Cloudflare D1 adapter.
// Call only from trusted authenticated services; no caller-supplied authorization decisions.
import {completeTask} from './workflow-engine.mjs';
export function createStore(db){
 function transaction(fn){
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn();db.exec('COMMIT');return result;}
  catch(e){db.exec('ROLLBACK');throw e;}
 }
 function loadRun(id){
  const row=db.prepare('SELECT * FROM ssos_run WHERE id=?').get(id);
  if(!row)throw Error('run-not-found');
  const state=JSON.parse(row.state);
  if(state.id!==row.id||state.workflowId!==row.workflow_id||state.version!==row.workflow_version||state.revision!==row.revision||state.status!==row.status)throw Error('state-mismatch');
  return state;
 }
 function finish({runId,taskId,actor,evidenceId,expectedRevision,authorize,eventId,now}){
  return transaction(()=>{
   if(typeof authorize!=='function'||!eventId||!Number.isFinite(now))throw Error('invalid-context');
   const run=loadRun(runId);
   const row=db.prepare("SELECT * FROM ssos_policy WHERE id=? AND version=? AND kind='workflow' AND status='approved'").get(run.workflowId,run.version);
   if(!row||!(Date.parse(row.review_due)>now))throw Error('workflow-not-current');
   const w={...JSON.parse(row.definition),id:row.id,version:row.version,status:row.status};
   const e=db.prepare('SELECT * FROM ssos_evidence WHERE id=? AND run_id=? AND task_id=?').get(evidenceId,runId,taskId);
   if(!e||e.actor_id!==actor.id||!e.verified_by||e.verified_by===actor.id)throw Error('unverified-evidence');
   const decision=authorize({db,actor,action:'complete-task',resource:runId+':'+taskId,now});
   const next=completeTask(w,run,{taskId,actor,evidence:{id:e.id,verified:true},expectedRevision,decision});
   const updated=db.prepare('UPDATE ssos_run SET revision=?,status=?,state=? WHERE id=? AND revision=?').run(next.revision,next.status,JSON.stringify(next),runId,expectedRevision);
   if(updated.changes!==1)throw Error('revision-conflict');
   db.prepare('INSERT INTO ssos_audit(event_id,actor_id,action,resource,outcome,created_at,details) VALUES(?,?,?,?,?,?,?)').run(eventId,actor.id,'complete-task',runId+':'+taskId,'complete',new Date(now).toISOString(),JSON.stringify({evidenceId,revision:next.revision}));
   return next;
  });
 }
 return {loadRun,finish};
}
