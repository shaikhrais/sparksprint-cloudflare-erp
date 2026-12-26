// Server-side integration boundary. Deliberately fail closed without a verified ERP adapter.
const OFFER_IDS=["local-seo-hamilton","web-design-hamilton","seo-hamilton","website-redesign-hamilton","google-business-profile-hamilton","website-speed-hamilton","landing-page-design-hamilton","ecommerce-web-design-hamilton","google-ads-management-hamilton","facebook-ads-hamilton","social-media-management-hamilton","social-content-hamilton","branding-hamilton","conversion-tracking-hamilton","email-marketing-hamilton","crm-automation-hamilton","clinic-marketing-hamilton","restaurant-marketing-hamilton","contractor-marketing-hamilton","business-growth-automation-hamilton","small-business-monthly-subscriptions"];
const inquiryTypes=['contact','free_audit','consultation','service_inquiry'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const intakeJson=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function makeIntakeHandler({origin,persist,authorize}){
 // `authorize(req)` must be the deployed spam/rate-limit guard; `persist` must be the existing ERP's atomic insert/get service.
 return async function handle(req){
  if(req.method!=='POST')return intakeJson({error:'Method not allowed'},405);
  if(typeof persist!=='function'||typeof authorize!=='function'||typeof origin!=='string')return intakeJson({error:'Intake unavailable'},503);
  if(req.headers.get('Origin')!==origin)return intakeJson({error:'Invalid request origin'},403);
  if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return intakeJson({error:'Invalid content type'},415);
  const rawRequestId=req.headers.get('Idempotency-Key');if(!uuid.test(rawRequestId||''))return intakeJson({error:'Invalid request identity'},400);
  const requestId=rawRequestId.toLowerCase();
  try{if(!await authorize(req))return intakeJson({error:'Request not accepted'},429)}catch{return intakeJson({error:'Intake unavailable'},503)}
  let b;try{
   const reader=req.body?.getReader();if(!reader)return intakeJson({error:'Missing body'},400);const decoder=new TextDecoder();let raw='',length=0;
   while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();return intakeJson({error:'Request too large'},413)}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();b=JSON.parse(raw);
  }catch{return intakeJson({error:'Invalid request'},400)}
  if(b?.offerId!==undefined&&(!OFFER_IDS.includes(b.offerId)||b.type!=='service_inquiry'))return intakeJson({error:'Invalid offer'},400);
  const f=b?.fields;if(!inquiryTypes.includes(b?.type)||!f||Array.isArray(f)||Object.keys(b).some(k=>!['type','fields','offerId'].includes(k))||Object.keys(f).some(k=>!['name','phone','email','website','message','permission'].includes(k))||f.permission!==true)return intakeJson({error:'Invalid inquiry or missing permission'},400);
  const limits={name:100,phone:25,email:200,website:300,message:1000};const fields={};for(const [k,max] of Object.entries(limits)){const value=f[k]??'';if(typeof value!=='string'||value.length>max)return intakeJson({error:'Invalid field'},400);fields[k]=value.trim()}
  if(!fields.name||!/^[+\d\s().-]+$/.test(fields.phone)||fields.phone.replace(/\D/g,'').length<7||fields.phone.replace(/\D/g,'').length>15)return intakeJson({error:'Name and valid phone required'},400);
  if(fields.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))return intakeJson({error:'Invalid email'},400);
  if(fields.website){try{const u=new URL(fields.website);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error()}catch{return intakeJson({error:'Invalid website'},400)}}
  if(b.type==='free_audit'&&!fields.website)return intakeJson({error:'Website required'},400);
  fields.permission=true;
  try{const saved=await persist({requestId,type:b.type,fields,...(b.offerId?{offerId:b.offerId}:{}),source:'web',marketingConsent:false});
   if(saved?.conflict===true)return intakeJson({error:'Request conflicts with an earlier inquiry'},409);
   if(saved?.status!=='SAVED'||!saved.reference||!/^cv_[a-f0-9]{32}$/.test(saved.conversionId||''))return intakeJson({error:'No confirmed CRM save'},503);
   return intakeJson({status:'SAVED',reference:saved.reference,conversionId:saved.conversionId},201);
  }catch{return intakeJson({error:'Intake unavailable'},503)}
 };
}

// Production adapter candidate: use only after ERP contract and deployment approval.
// D1 batch is atomic; no production DB is accessed by this module in tests.
const tableFields='id,module,data,status,revision,created_at,updated_at,created_by,updated_by';
const actor='campaign_web';
const validId=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const string=x=>typeof x==='string'?x.trim():'';
async function saveErpInquiry(db,{requestId,type,fields,offerId,test=true}) {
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





const qaFixture={name:'QA Test Caller',phone:'+12895550100',email:'qa@example.invalid',website:'https://example.invalid',message:'Synthetic campaign test',permission:true};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'none'; script-src 'self' https://connect.facebook.net; style-src 'self'; img-src 'self' https://www.facebook.com; connect-src 'self' https://www.facebook.com https://connect.facebook.net; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const json=(x,status=200)=>Response.json(x,{status,headers});
const matches=(x,s)=>typeof s==='string'&&s.length>=32&&x==='Bearer '+s;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function fingerprint(salt,ip){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+'\0'+ip)));}
function mode(env,origin){if(env.QA_MODE==='true'&&env.DB&&env.SITE_ORIGIN===origin&&env.RATE_LIMIT_SALT?.length>=32)return 'qa';if(env.LIVE_INTAKE_ENABLED==='true'&&env.DB&&env.CRM_DB&&env.SITE_ORIGIN===origin&&origin==='https://campaign.sparksprint.ca'&&env.ADMIN_SECRET?.length>=32&&env.RATE_LIMIT_SALT?.length>=32)return 'live';return 'unavailable'}
async function authorize(req,env){const ip=req.headers.get('CF-Connecting-IP');if(!ip||ip.length>64)return false;const fp=await fingerprint(env.RATE_LIMIT_SALT,ip),windowStart=Math.floor(Date.now()/3600000)*3600000;const row=await env.DB.prepare('INSERT INTO campaign_rate(fingerprint,window_start,hits) VALUES(?,?,1) ON CONFLICT(fingerprint,window_start) DO UPDATE SET hits=hits+1 RETURNING hits').bind(fp,windowStart).first();return row?.hits<=10;}
async function persist(env,m,input){if(m==='live')return saveErpInquiry(env.CRM_DB,{...input,test:false});const f=input.fields;if(m==='qa'&&(input.type!=='free_audit'||Object.keys(qaFixture).some(k=>qaFixture[k]!==f[k])))return {conflict:true};const payload=JSON.stringify({type:input.type,fields:f});const reference='SS-'+crypto.randomUUID(),conversion='cv_'+crypto.randomUUID().replaceAll('-',''),now=new Date().toISOString();await env.DB.prepare('INSERT INTO campaign_inquiries(request_id,reference,conversion_id,received_at,inquiry_type,name,phone,email,website,message,callback_permission,marketing_consent,test,payload) SELECT ?,?,?,?,?,?,?,?,?,?,1,0,?,? WHERE NOT EXISTS(SELECT 1 FROM campaign_inquiries WHERE request_id COLLATE NOCASE=? AND request_id COLLATE BINARY<>?) ON CONFLICT(request_id) DO NOTHING').bind(input.requestId,reference,conversion,now,input.type,f.name,f.phone,f.email,f.website,f.message,m==='qa'?1:0,payload,input.requestId,input.requestId).run();const row=await env.DB.prepare('SELECT reference,conversion_id,payload FROM campaign_inquiries WHERE request_id=? AND test=? AND NOT EXISTS(SELECT 1 FROM campaign_inquiries WHERE request_id COLLATE NOCASE=? AND request_id COLLATE BINARY<>?)').bind(input.requestId,m==='qa'?1:0,input.requestId,input.requestId).first();if(!row||row.payload!==payload)return {conflict:true};return {status:'SAVED',reference:row.reference,conversionId:row.conversion_id};}
const campaignWorker = {async fetch(req,env){const url=new URL(req.url),m=mode(env,url.origin),indexable=m==='live'&&url.origin==='https://campaign.sparksprint.ca';if(req.method==='GET'&&url.pathname==='/google7095f19c6a712297.html'&&url.origin==='https://campaign.sparksprint.ca')return new Response('google-site-verification: google7095f19c6a712297.html',{headers:{...headers,'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex'}});const publicPaths=['/',...OFFER_IDS.map(id=>'/offers/'+id+'/'),...Object.keys(ASSETS).filter(path=>/^\/guides\/[a-z0-9-]+\/$/.test(path))];if(req.method==='GET'&&url.pathname==='/8f6d2a7c91304b5eab412cab7f8f6c19.txt'&&url.origin==='https://campaign.sparksprint.ca')return new Response('8f6d2a7c91304b5eab412cab7f8f6c19',{headers:{...headers,'Content-Type':'text/plain; charset=utf-8','X-Robots-Tag':'noindex'}});if(req.method==='GET'&&url.pathname==='/robots.txt')return new Response(indexable?'User-agent: GPTBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /\n\nUser-agent: *\nAllow: /\nDisallow: /api/\nSitemap: https://campaign.sparksprint.ca/sitemap.xml\n':'User-agent: *\nAllow: /\n',{headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});if(req.method==='GET'&&url.pathname==='/sitemap.xml'){if(!indexable)return json({error:'Not found'},404);return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+publicPaths.map(path=>'<url><loc>https://campaign.sparksprint.ca'+path+'</loc></url>').join('')+'</urlset>',{headers:{...headers,'Content-Type':'application/xml; charset=utf-8'}})}if(req.method==='GET'&&indexable&&!url.pathname.endsWith('/')&&publicPaths.includes(url.pathname+'/'))return new Response(null,{status:301,headers:{...headers,Location:url.origin+url.pathname+'/'+url.search}});if(req.method==='GET'&&Object.hasOwn(ASSETS,url.pathname)){const [body,type]=ASSETS[url.pathname];const publicPage=indexable&&publicPaths.includes(url.pathname);const content=publicPage?body.replace('<meta name="robots" content="noindex,nofollow">','<meta name="robots" content="index,follow"><link rel="canonical" href="https://campaign.sparksprint.ca'+url.pathname+'">'):type==='image/webp'?Uint8Array.from(atob(body),c=>c.charCodeAt(0)):body;return new Response(content,{headers:{...headers,'Content-Type':type,...(type.startsWith('text/html')&&!publicPage?{'X-Robots-Tag':'noindex, nofollow'}:{})}})}if(req.method==='GET'&&url.pathname==='/health')return json({status:m,liveIntake:m==='live'});if(req.method==='GET'&&url.pathname==='/api/config')return json({mode:m,pixelId:m==='live'&&env.TRACKING_ENABLED==='true'&&/^\d{10,20}$/.test(env.META_PIXEL_ID||'')?env.META_PIXEL_ID:null});if(url.pathname==='/api/public/inquiries'){if(m==='unavailable')return json({error:'Intake unavailable'},503);return makeIntakeHandler({origin:url.origin,authorize:r=>authorize(r,env),persist:i=>persist(env,m,i)})(req)}if(url.pathname.startsWith('/api/admin/')){if(m!=='qa'||!matches(req.headers.get('Authorization'),env.ADMIN_SECRET))return json({error:'Unauthorized'},401);try{if(req.method==='GET'&&url.pathname==='/api/admin/inquiries'){const {results}=await env.DB.prepare('SELECT reference,received_at,inquiry_type,name,phone,email,website,message,status,source FROM campaign_inquiries WHERE test=? ORDER BY received_at DESC LIMIT 100').bind(m==='qa'?1:0).all();return json({rows:results})}if(req.method==='PATCH'&&url.pathname.startsWith('/api/admin/inquiries/')){if(req.headers.get('Origin')!==url.origin)return json({error:'Origin not allowed'},403);const reference=decodeURIComponent(url.pathname.slice('/api/admin/inquiries/'.length));if(!/^SS-[a-f0-9-]{36}$/.test(reference))return json({error:'Invalid reference'},400);const b=await req.json();if(!['pending','in_progress','resolved','closed'].includes(b?.status))return json({error:'Invalid status'},400);const r=await env.DB.batch([env.DB.prepare('UPDATE campaign_inquiries SET status=? WHERE reference=? AND test=?').bind(b.status,reference,m==='qa'?1:0),env.DB.prepare('UPDATE campaign_followups SET status=? WHERE inquiry_reference IN (SELECT reference FROM campaign_inquiries WHERE reference=? AND test=?)').bind(b.status,reference,m==='qa'?1:0)]);return r[0].meta?.changes===1?json({updated:true}):json({error:'Not found'},404)}}catch{return json({error:'Unable to complete request'},503)}}return json({error:'Not found'},404)},async scheduled(event,env,ctx){if(env.DB)ctx.waitUntil(env.DB.prepare('DELETE FROM campaign_rate WHERE window_start < ?').bind(Date.now()-86400000).run())}};

// Keep campaign SEO slugs while routing only /offers/ and /guides/.
function mountCampaign(worker) {
 const origin='https://sparksprint.ca',legacy='https://campaign.sparksprint.ca';
 const path=p=>p==='/'||p.startsWith('/#')||p.startsWith('/?')?'/offers/'+p.slice(1):/^\/(offers|guides)(\/|$)/.test(p)?p:'/offers/assets'+p;
 const rewrite=text=>text.replace(/https:\/\/campaign\.sparksprint\.ca(\/[^\s"'<>\\)]*)?/g,(_,p)=>origin+path(p||'/'))
 .replace(/(["'`])\/(?!\/)([^"'`\s<>]*)\1/g,(_,q,p)=>q+path('/'+p)+q)
 .replace(/url\(\/(?!\/)([^)\s]*)/g,(_,p)=>'url('+path('/'+p));
 return {
  async fetch(req,env,ctx) {
   const url=new URL(req.url);
   const redirect=p=>new Response(null,{status:308,headers:{Location:origin+path(p)+url.search,'Cache-Control':'no-store'}});
   if(url.origin===legacy)return redirect(url.pathname);
   if(url.origin!==origin)return worker.fetch(req,env,ctx);
   if(url.pathname==='/dsfs'||url.pathname.startsWith('/dsfs/'))return redirect(url.pathname.slice(5)||'/');
   if(url.pathname==='/offers')return redirect('/');
   if(!url.pathname.startsWith('/offers/')&&!url.pathname.startsWith('/guides/'))return new Response('Not found',{status:404});
   const sentOrigin=req.headers.get('Origin');
   if(sentOrigin&&sentOrigin!==origin)return Response.json({error:'Origin not allowed'},{status:403,headers:{'Cache-Control':'no-store'}});
   if(!['GET','HEAD','OPTIONS'].includes(req.method)&&sentOrigin!==origin)return Response.json({error:'Origin not allowed'},{status:403,headers:{'Cache-Control':'no-store'}});
   const p=url.pathname==='/offers/'?'/':url.pathname.startsWith('/offers/assets/')?url.pathname.slice('/offers/assets'.length):url.pathname;
   const requestHeaders=new Headers(req.headers);if(sentOrigin)requestHeaders.set('Origin',legacy);
   const forwarded=new Request(legacy+p+url.search,new Request(req,{headers:requestHeaders}));
   const result=await worker.fetch(forwarded,env,ctx),responseHeaders=new Headers(result.headers);
   const location=responseHeaders.get('Location');
   if(location)responseHeaders.set('Location',location.startsWith('/')?origin+path(location):rewrite(location));
   const type=responseHeaders.get('Content-Type')||'';if(type.startsWith('image/')&&p.startsWith('/images/'))responseHeaders.set('Cache-Control','public, max-age=86400');
   if(!type.startsWith('image/')&&/text\/|javascript|xml|json/.test(type)) {
    const content=rewrite(await result.text());responseHeaders.delete('Content-Length');responseHeaders.delete('Content-Encoding');
    return new Response(content,{status:result.status,headers:responseHeaders});
   }
   return new Response(result.body,{status:result.status,headers:responseHeaders});
  },
  scheduled(event,env,ctx){return worker.scheduled?.(event,env,ctx)}
 };
}

// Consent-gated server-side GA4 conversion; existing CRM response and scheduled work stay unchanged.
const SS_TYPES=new Set(['contact','free_audit','consultation','service_inquiry']);
const SS_ORIGIN='https://sparksprint.ca',SS_ENDPOINT='/offers/assets/api/public/inquiries';
function ssAnalyticsContext(req){const u=new URL(req.url);if(u.origin!==SS_ORIGIN||u.pathname!==SS_ENDPOINT||req.method!=='POST'||req.headers.get('Origin')!==SS_ORIGIN||req.headers.get('X-SS-Analytics-Consent')!=='granted')return null;const cid=req.headers.get('X-SS-Analytics-Client')||'',sid=req.headers.get('X-SS-Analytics-Session')||'';if(!/^\d{1,16}\.\d{1,16}$/.test(cid)||!/^\d{1,13}$/.test(sid)||Number(sid)<=0)return null;return {client_id:cid,session_id:Number(sid)}}
function ssConversionPayload(context,type){if(!context||!SS_TYPES.has(type))return null;return {client_id:context.client_id,consent:{ad_user_data:'DENIED',ad_personalization:'DENIED'},events:[{name:'generate_lead',params:{inquiry_type:type,session_id:context.session_id,engagement_time_msec:1}}]}}
async function ssWithSavedConversion(base,req,env,ctx,send){const context=ssAnalyticsContext(req);if(!context||!env.GA4_MP_SECRET_V2||!ctx?.waitUntil)return base.fetch(req,env,ctx);const copy=req.clone();const result=await base.fetch(req,env,ctx);if(result.status!==201)return result;ctx.waitUntil((async()=>{try{const [body,saved]=await Promise.all([copy.json(),result.clone().json()]);if(saved.status!=='SAVED'||typeof saved.reference!=='string'||!saved.reference||!/^cv_[a-f0-9]{32}$/.test(saved.conversionId||''))return;const payload=ssConversionPayload(context,body.type);if(!payload)return;await send(env,saved.conversionId,payload)}catch{}})());return result}
async function ssSendSavedConversion(env,conversionID,payload,fetcher=fetch){if(!env.DB||!env.GA4_MP_SECRET_V2)return false;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(conversionID));const key=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');await env.DB.prepare("CREATE TABLE IF NOT EXISTS ss_analytics_delivery (event_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL, status TEXT NOT NULL)").run();const claim=await env.DB.prepare("INSERT OR IGNORE INTO ss_analytics_delivery(event_hash,created_at,status) VALUES(?,?,'claimed')").bind(key,Date.now()).run();if(claim?.meta?.changes!==1)return false;let ok=false;try{const url=new URL('https://www.google-analytics.com/mp/collect');url.searchParams.set('measurement_id','G-1KPPN2LZ4Y');url.searchParams.set('api_secret',env.GA4_MP_SECRET_V2);const response=await fetcher(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error'});ok=response.ok}catch{}try{await env.DB.prepare("UPDATE ss_analytics_delivery SET status=? WHERE event_hash=?").bind(ok?'accepted':'failed',key).run()}catch{}return ok}
const ssCampaign=mountCampaign(campaignWorker);
export default {fetch(req,env,ctx){return ssWithSavedConversion(ssCampaign,req,env,ctx,ssSendSavedConversion)},scheduled(event,env,ctx){return ssCampaign.scheduled(event,env,ctx)}};