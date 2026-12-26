// Production adapter candidate: use only after ERP contract and deployment approval.
// D1 batch is atomic; no production DB is accessed by this module in tests.
const tableFields='id,module,data,status,revision,created_at,updated_at,created_by,updated_by';
const actor='campaign_web';
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const string=x=>typeof x==='string'?x.trim():'';
export async function saveErpInquiry(db,{requestId,type,fields,offerId,test=true}) {
 if(!db||typeof requestId!=='string'||!validId.test(requestId)||fields?.permission!==true||!['contact','free_audit','consultation','service_inquiry'].includes(type))throw Error('Invalid inquiry');
 requestId=requestId.toLowerCase();
 const id='campaign-'+requestId, workflowId=id+'-followup', reference='SS-'+requestId, conversionId='cv_'+requestId.replaceAll('-','').toLowerCase(),now=new Date().toISOString();
 const lead={reference,callerName:string(fields.name),contactNumber:string(fields.phone),contactPermission:true,marketingConsent:false,serviceNeeded:type,notes:JSON.stringify({...(offerId?{offerId}:{}),email:string(fields.email),website:string(fields.website),message:string(fields.message)}),source:actor,test};
 const workflow={reference,sourceRecordId:id,title:'Follow up on campaign inquiry',kind:'callback',dueDate:'',preferredCallbackTime:'',test};
 const payload=JSON.stringify(lead),followup=JSON.stringify(workflow);
 // Reserve the canonical identity atomically. Historical differently-cased IDs
 // require operator reconciliation: never overwrite, migrate or create a second pair.
 const legacyVariant="EXISTS(SELECT 1 FROM suite_records WHERE id COLLATE NOCASE IN (?,?) AND id COLLATE BINARY NOT IN (?,?)) OR EXISTS(SELECT 1 FROM suite_activity WHERE id COLLATE NOCASE IN (?,?) AND id COLLATE BINARY NOT IN (?,?))";
 const record=(rid,mod,data,status)=>db.prepare(`INSERT INTO suite_records (${tableFields}) VALUES(?,?,CASE WHEN ${legacyVariant} THEN NULL ELSE ? END,?,1,?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=CASE WHEN suite_records.module=excluded.module AND suite_records.created_by=excluded.created_by AND suite_records.data=excluded.data THEN suite_records.data ELSE NULL END`).bind(rid,mod,id,workflowId,id,workflowId,id+'-created',workflowId+'-created',id+'-created',workflowId+'-created',data,status,now,now,actor,actor);
 const activity=(rid,mod)=>db.prepare(`INSERT INTO suite_activity (id,actor,module,record_id,action,revision,occurred_at) SELECT ?,?,?,?,'create',1,? WHERE EXISTS(SELECT 1 FROM suite_records WHERE id=? AND module=? AND created_by=? AND data=?) ON CONFLICT(id) DO UPDATE SET actor=CASE WHEN suite_activity.actor=excluded.actor AND suite_activity.module=excluded.module AND suite_activity.record_id=excluded.record_id AND suite_activity.action=excluded.action THEN suite_activity.actor ELSE NULL END`).bind(rid+'-created',actor,mod,rid,now,rid,mod,actor,mod==='leads'?payload:followup);
 // First insert lead, then only create workflow if exact lead payload exists.
 const linked=db.prepare(`INSERT INTO suite_records (${tableFields}) SELECT ?,?,?,?,1,?,?,?,? WHERE EXISTS(SELECT 1 FROM suite_records WHERE id=? AND module='leads' AND created_by=? AND data=?) ON CONFLICT(id) DO UPDATE SET data=CASE WHEN suite_records.module=excluded.module AND suite_records.created_by=excluded.created_by AND suite_records.data=excluded.data THEN suite_records.data ELSE NULL END`).bind(workflowId,'workflows',followup,'open',now,now,actor,actor,id,actor,payload);
 try{await db.batch([record(id,'leads',payload,'new'),linked,activity(id,'leads'),activity(workflowId,'workflows')]);}catch(e){if(/NOT NULL constraint failed/.test(String(e)))return {conflict:true};throw e;}
 const existing=await db.prepare("SELECT id, module, data FROM suite_records WHERE id IN (?,?) ORDER BY id").bind(id,workflowId).all();
 const a=existing.results.find(x=>x.id===id),b=existing.results.find(x=>x.id===workflowId);
 if(!a||a.module!=='leads'||a.data!==payload||!b||b.module!=='workflows'||b.data!==followup)return {conflict:true};
 return {status:'SAVED',reference,conversionId};
}
