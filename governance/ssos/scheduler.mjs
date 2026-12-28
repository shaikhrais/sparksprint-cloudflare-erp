import {startWorkflow,validateWorkflow} from './workflow-engine.mjs';
// QA candidate. Trusted scheduler supplies stable occurrence IDs and authenticated actor.
export function createScheduler(db,{authorize,clock=Date.now,newId=()=>crypto.randomUUID()}={}){
 if(typeof authorize!=='function')throw Error('missing-authorizer');
 function create({workflowId,occurrenceId,actor}){
  if(![workflowId,occurrenceId,actor?.id].every(x=>typeof x==='string'&&x.trim())||occurrenceId.length>200)throw Error('invalid-request');
  const runId=JSON.stringify([workflowId,occurrenceId]);
  db.exec('BEGIN IMMEDIATE');
  try{
   const now=clock();
   const row=db.prepare("SELECT * FROM ssos_policy WHERE id=? AND kind='workflow' AND status='approved'").get(workflowId);
   if(!row||!(Date.parse(row.review_due)>now))throw Error('workflow-not-current');
   const decision=authorize({db,actor,action:'start-workflow',resource:workflowId,now});
   if(decision?.allowed!==true||decision.resource!==workflowId)throw Error('forbidden');
   const old=db.prepare('SELECT state FROM ssos_run WHERE id=?').get(runId);
   if(old){db.exec('COMMIT');return {created:false,run:JSON.parse(old.state)};}
   const w={...JSON.parse(row.definition),id:row.id,version:row.version,status:row.status};
   const run=startWorkflow(w,decision,runId);
   db.prepare('INSERT INTO ssos_run(id,workflow_id,workflow_version,revision,status,state) VALUES(?,?,?,?,?,?)').run(run.id,w.id,w.version,0,run.status,JSON.stringify(run));
   db.prepare('INSERT INTO ssos_audit(event_id,actor_id,action,resource,outcome,created_at,details) VALUES(?,?,?,?,?,?,?)').run(newId(),actor.id,'start-workflow',workflowId,'complete',new Date(now).toISOString(),JSON.stringify({runId}));
   db.exec('COMMIT');return {created:true,run};
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function ready(w,run,actor){
  validateWorkflow(w);
  if(w.status!=='approved'||run.status!=='active'||run.workflowId!==w.id||run.version!==w.version)return [];
  return w.tasks.filter(t=>t.role===actor.role&&run.tasks[t.id]?.status==='pending'&&t.dependsOn.every(d=>run.tasks[d]?.status==='complete')&&authorize({db,actor,action:'complete-task',resource:run.id+':'+t.id,now:clock()})?.allowed===true).map(t=>({runId:run.id,taskId:t.id,name:t.name,role:t.role,expectedRevision:run.revision}));
 }
 return {create,ready};
}
