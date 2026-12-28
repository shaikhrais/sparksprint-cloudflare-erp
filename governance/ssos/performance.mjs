// Pure QA evaluator. Inputs must be resolved from trusted persisted records.
export function measure(runs,now){
 if(!Array.isArray(runs)||!Number.isFinite(now))throw Error('invalid-context');
 const counts={total:0,complete:0,active:0,blocked:0,cancelled:0,unknown:0,overdue:0,missingDeadline:0,unverifiedCompletion:0};
 const escalations=[],seen=new Set();
 for(const run of runs){
  if(!run||typeof run.id!=='string'||!run.id||seen.has(run.id))throw Error('invalid-or-duplicate-run');
  seen.add(run.id);counts.total++;
  const status=run.status;
  if(status==='complete'){
   if(run.completionVerified===true)counts.complete++;
   else{counts.unverifiedCompletion++;counts.unknown++;escalations.push({runId:run.id,reason:'unverified-completion'});}
  }else if(['active','blocked','cancelled'].includes(status))counts[status]++;
  else counts.unknown++;
  if(status==='active'||status==='blocked'){
   const due=typeof run.dueAt==='string'?Date.parse(run.dueAt):NaN;
   if(!Number.isFinite(due)){counts.missingDeadline++;escalations.push({runId:run.id,reason:'missing-sla'});}
   else if(due<=now){counts.overdue++;escalations.push({runId:run.id,reason:'overdue',overdueMs:now-due});}
   if(status==='blocked')escalations.push({runId:run.id,reason:'blocked'});
  }
 }
 const denominator=counts.total-counts.cancelled;
 return {counts,verifiedCompletionRate:denominator?counts.complete/denominator:null,escalations};
}
export function evaluateTarget({actual,target,direction}={}){
 if(!Number.isFinite(actual)||!Number.isFinite(target)||!['at-least','at-most'].includes(direction))return {status:'unmeasured',variance:null};
 return {status:(direction==='at-least'?actual>=target:actual<=target)?'met':'missed',variance:actual-target};
}
