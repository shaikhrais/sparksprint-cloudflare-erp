// Pure state transitions for QA; trusted adapters must authenticate, persist atomically and authorize every transition.
export function validateWorkflow(w) {
 if(!w || !Array.isArray(w.tasks) || !w.tasks.length) throw Error('invalid-workflow');
 const seen=new Set();
 for(const t of w.tasks){
  if(typeof t.id!=='string'||!t.id||seen.has(t.id)||!Array.isArray(t.dependsOn)||!t.dependsOn.every(d=>seen.has(d))||!t.role||!t.evidence) throw Error('invalid-task-graph');
  seen.add(t.id);
 }
 return true;
}
export function startWorkflow(w, decision, runId){
 validateWorkflow(w);
 if(w.status!=='approved'||decision?.allowed!==true||decision.resource!==w.id||!runId) throw Error('not-authorized');
 return {id:runId,workflowId:w.id,version:w.version,revision:0,status:'active',tasks:Object.fromEntries(w.tasks.map(t=>[t.id,{status:'pending'}]))};
}
export function completeTask(w,run,{taskId,actor,evidence,expectedRevision,decision}){
 validateWorkflow(w);
 if(w.status!=='approved'||run.workflowId!==w.id||run.version!==w.version||run.status!=='active'||run.revision!==expectedRevision) throw Error('stale-or-inactive');
 const t=w.tasks.find(t=>t.id===taskId);
 if(!t||run.tasks[taskId]?.status!=='pending'||!t.dependsOn.every(d=>run.tasks[d]?.status==='complete')) throw Error('dependency-or-state');
 if(decision?.allowed!==true||decision.resource!==run.id+':'+taskId||actor?.role!==t.role||!actor.id||evidence?.verified!==true||typeof evidence.id!=='string'||!evidence.id.trim()) throw Error('missing-authorization-or-evidence');
 if(t.role==='independent-reviewer'&&Object.values(run.tasks).some(x=>x.actorId===actor.id)) throw Error('self-review');
 const tasks={...run.tasks,[taskId]:{status:'complete',actorId:actor.id,evidenceId:evidence.id}};
 return {...run,tasks,revision:run.revision+1,status:Object.values(tasks).every(x=>x.status==='complete')?'complete':'active'};
}
