import {RequestError} from './errors.mjs';
export const outcomes=['attempted','no_answer','reached','resolved'];
const open="test=1 AND status IN ('pending','in_progress')";
export const torontoToday=(now=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
export async function dashboard(db,now=new Date()){
 const today=torontoToday(now);
 const dateStart=new Date(now);dateStart.setTime(dateStart.getTime()-7*86400000);
 const summary=await db.prepare("SELECT COUNT(*) AS total,COALESCE(SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END),0) AS newInquiries,COALESCE(SUM(CASE WHEN status='in_progress' THEN 1 ELSE 0 END),0) AS inProgress,COALESCE(SUM(CASE WHEN status IN ('resolved','closed') THEN 1 ELSE 0 END),0) AS completed,COALESCE(SUM(CASE WHEN "+open+" AND callbackPermission=1 AND numberConfirmed=1 AND preferredCallbackDate < ? THEN 1 ELSE 0 END),0) AS overdue,COALESCE(SUM(CASE WHEN "+open+" AND callbackPermission=1 AND numberConfirmed=1 AND preferredCallbackDate = ? THEN 1 ELSE 0 END),0) AS dueToday,COALESCE(SUM(CASE WHEN receivedAtUtc>=? THEN 1 ELSE 0 END),0) AS last7Days FROM inquiries WHERE test=1").bind(today,today,dateStart.toISOString()).first();
 const {results:rows}=await db.prepare("SELECT id,callerName,preferredCallbackNumber,preferredCallbackDate,preferredCallbackTime,callbackTimezone,inquiryType,department,urgency,status,receivedAtUtc FROM inquiries WHERE "+open+" AND callbackPermission=1 AND numberConfirmed=1 AND preferredCallbackNumber IS NOT NULL ORDER BY CASE WHEN preferredCallbackDate IS NULL THEN 2 WHEN preferredCallbackDate<? THEN 0 ELSE 1 END,preferredCallbackDate,preferredCallbackTime,receivedAtUtc LIMIT 100").bind(today).all();
 return {today,summary,rows,limit:100,liveIntake:false};
}
export async function history(db,id){
 const exists=await db.prepare('SELECT id FROM inquiries WHERE id=? AND test=1').bind(id).first();
 if(!exists)return null;
 return (await db.prepare('SELECT id,outcome,created_at FROM inquiry_followups WHERE inquiry_id=? ORDER BY created_at DESC LIMIT 100').bind(id).all()).results;
}
export async function logFollowup(db,id,b,requestId){
 if(typeof requestId!=='string'||!requestId.trim()||requestId.length>128||!b||Object.keys(b).length!==2||!outcomes.includes(b.outcome)||!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<1)throw new RequestError('Invalid follow-up action');
 const record=await db.prepare("SELECT id,status,callbackPermission,numberConfirmed,preferredCallbackNumber,(SELECT MAX(seq) FROM inquiry_audit WHERE entity_type='inquiry' AND entity_id=inquiries.id) AS revision FROM inquiries WHERE id=? AND test=1").bind(id).first();
 if(!record)return null;
 const previous=await db.prepare('SELECT id,outcome,created_at FROM inquiry_followups WHERE inquiry_id=? AND request_id=?').bind(id,requestId).first();
 if(previous){if(previous.outcome!==b.outcome)throw new RequestError('Idempotency key already used for a different outcome');return previous;}
 if(!Number.isSafeInteger(record.revision)||record.revision<1)throw Error('Missing inquiry audit revision');
 if(record.revision!==b.expectedRevision)throw new RequestError('Inquiry changed since review. Close and reopen the detail before saving.',409);
 if(!['pending','in_progress'].includes(record.status)||!record.callbackPermission||!record.numberConfirmed||!record.preferredCallbackNumber)throw new RequestError('Open inquiry and confirmed callback permission required');
 const row={id:crypto.randomUUID(),outcome:b.outcome,created_at:new Date().toISOString()};
 await db.prepare("INSERT INTO inquiry_followups(id,inquiry_id,request_id,outcome,created_at) SELECT ?,id,?,?,? FROM inquiries WHERE id=? AND test=1 AND status IN ('pending','in_progress') AND callbackPermission=1 AND numberConfirmed=1 AND preferredCallbackNumber IS NOT NULL AND preferredCallbackNumber<>'' AND (SELECT MAX(seq) FROM inquiry_audit WHERE entity_type='inquiry' AND entity_id=inquiries.id)=? ON CONFLICT(inquiry_id,request_id) DO NOTHING").bind(row.id,requestId,row.outcome,row.created_at,id,b.expectedRevision).run();
 const saved=await db.prepare('SELECT id,outcome,created_at FROM inquiry_followups WHERE inquiry_id=? AND request_id=?').bind(id,requestId).first();
 if(!saved)throw new RequestError('Inquiry changed since review. Close and reopen the detail before saving.',409);
 if(saved.outcome!==b.outcome)throw new RequestError('Idempotency key already used for a different outcome');
 return saved;
}
