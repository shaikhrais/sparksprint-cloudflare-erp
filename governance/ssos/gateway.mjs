// Pure QA evaluator. All policy and identity inputs must come from trusted server adapters.
// Never expose this function directly to caller-controlled policy, identity or evidence.
export function authorize({action, actor, resource, policies, standards, grants, now} = {}) {
  const deny = reason => ({allowed:false, reason, action:typeof action === 'string' ? action : null});
  if (![action,actor?.id,resource].every(x=>typeof x==='string' && x.trim()) ||
      !Number.isFinite(now) || ![policies,standards,grants].every(Array.isArray)) return deny('invalid-context');
  const current = p => p?.status==='approved' && typeof p.version==='string' &&
    p.version.trim() && typeof p.approvedBy==='string' && p.approvedBy.trim() &&
    p.approvedBy!==actor.id && p.approvedBy!==p.ownerId &&
    Number.isFinite(Date.parse(p.reviewDue)) && Date.parse(p.reviewDue)>now;
  const matches=policies.filter(p=>p?.action===action);
  if(matches.length!==1 || !current(matches[0])) return deny('missing-or-invalid-protocol');
  const p=matches[0];
  const s=standards.filter(x=>x?.id===p.standard);
  if(s.length!==1 || !current(s[0])) return deny('missing-or-invalid-standard');
  if(!grants.some(g=>g?.actorId===actor.id && g.action===action && g.resource===resource &&
    g.protocolVersion===p.version && g.standardVersion===s[0].version &&
    Number.isFinite(Date.parse(g.expiresAt)) && Date.parse(g.expiresAt)>now)) return deny('missing-grant');
  return {allowed:true,action,resource,protocolId:p.id,protocolVersion:p.version,standardVersion:s[0].version};
}
export async function executeGoverned(context,{audit,execute}={}) {
  if(typeof audit!=='function'||typeof execute!=='function') throw new Error('missing-adapter');
  const decision=authorize(context);
  await audit({phase:'authorization',...decision});
  if(!decision.allowed) return decision;
  // Adapter must bind the authorized action/resource, enforce idempotency, and record durable outcome.
  return { ...decision, result:await execute(decision) };
}
