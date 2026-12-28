// QA only. Trusted service must supply authenticated actor and scoped authorization.
export function createPolicyManager(db,{authorize,validateDefinition,clock=Date.now,newId=()=>crypto.randomUUID()}){
 if(typeof authorize!=='function'||typeof validateDefinition!=='function')throw Error('missing-adapter');
 function change(actor,action,resource,fn){
  db.exec('BEGIN IMMEDIATE');
  try{
   const now=clock(),d=authorize({db,actor,action,resource,now});
   if(d?.allowed!==true||d.resource!==resource)throw Error('forbidden');
   const result=fn(now);
   db.prepare('INSERT INTO ssos_audit(event_id,actor_id,action,resource,outcome,created_at,details) VALUES(?,?,?,?,?,?,?)').run(newId(),actor.id,action,resource,'complete',new Date(now).toISOString(),JSON.stringify(result));
   db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function approve({actor,id,version,reviewDue}){
  return change(actor,'approve-policy',id+':'+version,now=>{
   const row=db.prepare("SELECT * FROM ssos_policy WHERE id=? AND version=? AND status='draft'").get(id,version);
   if(!row||row.owner_id===actor.id||!(Date.parse(reviewDue)>now))throw Error('invalid-review');
   if(validateDefinition(row.kind,JSON.parse(row.definition))!==true)throw Error('invalid-definition');
   db.prepare("UPDATE ssos_policy SET status='retired' WHERE id=? AND status='approved'").run(id);
   const result=db.prepare("UPDATE ssos_policy SET status='approved',approved_by=?,review_due=? WHERE id=? AND version=? AND status='draft'").run(actor.id,reviewDue,id,version);
   if(result.changes!==1)throw Error('revision-conflict');
   return {id,version,status:'approved'};
  });
 }
 function revoke({actor,grantId}){
  return change(actor,'revoke-grant',grantId,now=>{
   const result=db.prepare('UPDATE ssos_grant SET revoked_at=? WHERE id=? AND revoked_at IS NULL').run(new Date(now).toISOString(),grantId);
   if(result.changes!==1)throw Error('grant-not-active');
   return {grantId,status:'revoked'};
  });
 }
 return {approve,revoke};
}
