const TYPES = new Set(['contact','free_audit','consultation','service_inquiry']);
const ORIGIN='https://sparksprint.ca';
const ENDPOINT='/offers/assets/api/public/inquiries';
export function analyticsContext(req){
 const u=new URL(req.url);
 if(u.origin!==ORIGIN||u.pathname!==ENDPOINT||req.method!=='POST'||req.headers.get('Origin')!==ORIGIN||req.headers.get('X-SS-Analytics-Consent')!=='granted')return null;
 const cid=req.headers.get('X-SS-Analytics-Client')||'',sid=req.headers.get('X-SS-Analytics-Session')||'';
 if(!/^\d{1,16}\.\d{1,16}$/.test(cid)||!/^\d{1,13}$/.test(sid)||Number(sid)<=0)return null;
 return {client_id:cid,session_id:Number(sid)};
}
export function conversionPayload(context,type){
 if(!context||!TYPES.has(type))return null;
 return {client_id:context.client_id,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},events:[{name:'generate_lead',params:{inquiry_type:type,session_id:context.session_id,engagement_time_msec:1}}]};
}
export async function withSavedConversion(base,req,env,ctx,send){
 const context=analyticsContext(req);
 if(!context||!env.GA4_MP_SECRET_V2||!ctx?.waitUntil)return base.fetch(req,env,ctx);
 const copy=req.clone();
 const result=await base.fetch(req,env,ctx);
 if(result.status!==201)return result;
 ctx.waitUntil((async()=>{
  try{
   const [body,saved]=await Promise.all([copy.json(),result.clone().json()]);
   if(saved.status!=='SAVED'||typeof saved.reference!=='string'||!saved.reference||!/^cv_[a-f0-9]{32}$/.test(saved.conversionId||''))return;
   const payload=conversionPayload(context,body.type);
   if(!payload)return;
   await send(env,saved.conversionId,payload);
  }catch{/* Tracking cannot break the CRM response. */}
 })());
 return result;
}
export async function sendSavedConversion(env,conversionID,payload,fetcher=fetch){
 if(!env.DB||!env.GA4_MP_SECRET_V2||!/^G-[A-Z0-9]+$/.test(env.GA4_MEASUREMENT_ID||''))return false;
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(conversionID));
 const key=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS ss_analytics_delivery (event_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, status TEXT NOT NULL)").run();
 const claim=await env.DB.prepare("INSERT OR IGNORE INTO ss_analytics_delivery(event_hash,created_at,status) VALUES(?,?,'claimed')").bind(key,Date.now()).run();
 if(claim?.meta?.changes!==1)return false;
 let ok=false;
 try{
  const url=new URL('https://www.google-analytics.com/mp/collect');
  url.searchParams.set('measurement_id',env.GA4_MEASUREMENT_ID);
  url.searchParams.set('api_secret',env.GA4_MP_SECRET_V2);
  const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error'});
  ok=response.ok;
 }catch{/* Do not retry ambiguous delivery. */}
 try{await env.DB.prepare("UPDATE ss_analytics_delivery SET status=? WHERE event_hash=?").bind(ok?'accepted':'failed',key).run()}catch{}
 return ok;
}
