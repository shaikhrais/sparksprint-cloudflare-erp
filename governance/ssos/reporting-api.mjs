import {measure} from './performance.mjs';
import {renderDashboard} from './dashboard.mjs';
// Trusted adapters must enforce tenant/resource scope and return verified persisted data.
export function createReportingApi({authenticate,authorize,audit,loadInventory,loadRuns,clock=Date.now,newId=()=>crypto.randomUUID()}={}){
 if(![authenticate,authorize,audit,loadInventory,loadRuns,clock,newId].every(x=>typeof x==='function'))throw Error('missing-adapter');
 const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 return async request=>{
  try{
   const path=new URL(request.url).pathname;
   if(!['/ssos','/api/ssos/inventory','/api/ssos/performance'].includes(path))return json(404,{error:'not-found'});
   if(request.method!=='GET')return json(405,{error:'method-not-allowed'});
   const actor=await authenticate(request);
   if(!actor?.id)return json(401,{error:'unauthenticated'});
   const action=path.endsWith('/performance')?'read-performance':'read-inventory',now=clock();
   const d=await authorize({actor,action,resource:path,now});
   const allowed=d?.allowed===true&&d.resource===path;
   await audit({eventId:newId(),actorId:actor.id,action,resource:path,outcome:allowed?'allow':'deny',now});
   if(!allowed)return json(403,{error:'forbidden'});
   if(action==='read-performance')return json(200,measure(await loadRuns({actor,resource:path}),now));
   const inventory=await loadInventory({actor,resource:path});
   if(path!=='/ssos')return json(200,inventory);
   return new Response(renderDashboard(inventory),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",'X-Content-Type-Options':'nosniff'}});
  }catch{return json(500,{error:'internal-error'});}
 };
}
