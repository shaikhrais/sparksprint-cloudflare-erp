// QA service: actor and authorization must be supplied by trusted server adapters.
export function createCorrectiveManager(db,{authorize,verifyEvidence,clock=Date.now,newId=()=>crypto.randomUUID()}={}){
 if(typeof authorize!=='function'||typeof verifyEvidence!=='function')throw Error('missing-adapter');
 const nonempty=x=>typeof x==='string'&&x.trim().length>0;
 function tx(actor,action,resource,fn){
  db.exec('BEGIN IMMEDIATE');
  try{
   const now=clock(),d=authorize({db,actor,action,resource,now});
   if(d?.allowed!==true||d.resource!==resource)throw Error('forbidden');
   const result=fn(now);
   db.prepare('INSERT INTO ssos_audit(event_id,actor_id,action,resource,outcome,created_at,details) VALUES(?,?,?,?,?,?,?)').run(newId(),actor.id,action,resource,'complete',new Date(now).toISOString(),JSON.stringify({id:result.id,status:result.status}));
   db.exec('COMMIT');return result;
  }catch(e){db.exec('ROLLBACK');throw e;}
 }
 function open({actor,sourceKey,reason,ownerId,dueAt}){
  return tx(actor,'open-corrective',sourceKey,now=>{
   if(![sourceKey,reason,ownerId].every(nonempty)||!(Date.parse(dueAt)>now))throw Error('invalid-input');
   const old=db.prepare("SELECT id,status FROM ssos_corrective_action WHERE source_key=? AND reason=? AND status!='closed'").get(sourceKey,reason);
   if(old)return {...old,created:false};
   const id=newId();
   db.prepare("INSERT INTO ssos_corrective_action(id,source_key,reason,owner_id,due_at,created_at,status) VALUES(?,?,?,?,?,?,'open')").run(id,sourceKey,reason,ownerId,dueAt,new Date(now).toISOString());
   return {id,status:'open',created:true};
  });
 }
 function transition({actor,id,expectedRevision,status,rootCause,resolution,evidenceId}){
  return tx(actor,'transition-corrective',id,()=>{
   const row=db.prepare('SELECT * FROM ssos_corrective_action WHERE id=?').get(id);
   if(!row||row.revision!==expectedRevision)throw Error('revision-conflict');
   const allowed={open:'investigating',investigating:'review',review:'closed'};
   if(allowed[row.status]!==status)throw Error('invalid-transition');
   if(status!=='closed'&&actor.id!==row.owner_id)throw Error('not-owner');
   if(status==='review'&&(![rootCause,resolution,evidenceId].every(nonempty)||verifyEvidence({db,actionId:id,sourceKey:row.source_key,evidenceId})!==true))throw Error('invalid-evidence');
   if(status==='closed'&&(actor.id===row.owner_id||verifyEvidence({db,actionId:id,sourceKey:row.source_key,evidenceId:row.evidence_id})!==true))throw Error('invalid-review');
   const changed=db.prepare('UPDATE ssos_corrective_action SET status=?,revision=revision+1,root_cause=?,resolution=?,evidence_id=?,verified_by=? WHERE id=? AND revision=?').run(status,status==='review'?rootCause:row.root_cause,status==='review'?resolution:row.resolution,status==='review'?evidenceId:row.evidence_id,status==='closed'?actor.id:null,id,expectedRevision);
   if(changed.changes!==1)throw Error('revision-conflict');
   return {id,status,revision:expectedRevision+1};
  });
 }
 return {open,transition};
}
