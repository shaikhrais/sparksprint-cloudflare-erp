import {authorize as evaluate} from './gateway.mjs';
// QA adapter: verifySession must validate signature, issuer, audience, expiry and revocation.
// lookupIdentity must resolve current roles from trusted server storage, never request claims.
export function createAuthenticator({verifySession,lookupIdentity}={}){
 if(typeof verifySession!=='function'||typeof lookupIdentity!=='function')throw Error('missing-identity-adapter');
 return async request=>{
  const match=/^Bearer ([^\s,]{1,8192})$/.exec(request.headers.get('authorization')||'');
  if(!match)return null;
  const session=await verifySession(match[1]);
  if(!session||typeof session.subject!=='string'||!session.subject)return null;
  const identity=await lookupIdentity(session.subject);
  if(!identity||identity.active!==true||identity.id!==session.subject||typeof identity.role!=='string'||!identity.role)return null;
  return Object.freeze({id:identity.id,role:identity.role});
 };
}
export function createAuthorizer(defaultDb){
 return function authorize({db=defaultDb,actor,action,resource,now}={}){
  if(!db||!actor?.id||typeof action!=='string'||typeof resource!=='string'||!Number.isFinite(now))return {allowed:false,reason:'invalid-context'};
  const rows=db.prepare("SELECT * FROM ssos_policy WHERE status='approved' AND kind IN ('protocol','standard')").all();
  const normalize=row=>({...JSON.parse(row.definition),id:row.id,version:row.version,status:row.status,ownerId:row.owner_id,approvedBy:row.approved_by,reviewDue:row.review_due});
  const policies=rows.filter(r=>r.kind==='protocol').map(normalize);
  const standards=rows.filter(r=>r.kind==='standard').map(normalize);
  const grants=db.prepare('SELECT * FROM ssos_grant WHERE actor_id=? AND action=? AND resource=? AND revoked_at IS NULL').all(actor.id,action,resource).filter(g=>policies.some(p=>p.id===g.protocol_id&&p.action===action&&p.version===g.protocol_version&&p.standard===g.standard_id)).map(g=>({actorId:g.actor_id,action:g.action,resource:g.resource,protocolVersion:g.protocol_version,standardVersion:g.standard_version,expiresAt:g.expires_at}));
  return evaluate({actor,action,resource,now,policies,standards,grants});
 };
}
export function createAudit(db){
 return function audit({eventId,actorId,action,resource,outcome,now}){
  if(![eventId,actorId,action,resource,outcome].every(x=>typeof x==='string'&&x.trim())||!Number.isFinite(now))throw Error('invalid-audit-event');
  db.prepare('INSERT INTO ssos_audit(event_id,actor_id,action,resource,outcome,created_at,details) VALUES(?,?,?,?,?,?,?)').run(eventId,actorId,action,resource,outcome,new Date(now).toISOString(),'{}');
 };
}
