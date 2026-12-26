import {fields, groups, types, statuses, ids, normalize, schemaVersion} from './contract.mjs';
import {page} from './ui.mjs';
import {getSettings,saveSettings} from './settings.mjs';
import {dashboard,history,logFollowup,outcomes} from './followups.mjs';
import {RequestError} from './errors.mjs';
import {readAudit} from './audit.mjs';
import {openapi} from './openapi.mjs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'};
const json=(x,status=200)=>Response.json(x,{status,headers});
const columns=['id','schemaVersion','source','callId','requestId','receivedAtUtc','department','status','test','marketingConsent',...Object.keys(fields)];
const select=columns.map(x=>'"'+x+'"').join(',');
const secretReady=value=>typeof value==='string'&&value.length>=32;
const configured=env=>!!(env.DB&&secretReady(env.VAPI_SECRET)&&secretReady(env.ADMIN_SECRET)&&env.VAPI_SECRET!==env.ADMIN_SECRET);
const matches=(value,secret)=>secretReady(secret)&&value===secret;
async function body(req){
  const cap=32000,declared=Number(req.headers.get('Content-Length'));
  if(declared>cap)throw new RequestError('Payload too large',413);
  if(!req.body)throw new RequestError('JSON object required');
  const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
  try{
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap){await reader.cancel();throw new RequestError('Payload too large',413);}raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();const parsed=JSON.parse(raw);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new RequestError('JSON object required');
    return parsed;
  }catch(error){if(error instanceof RequestError)throw error;throw new RequestError('Invalid JSON payload');}
  finally{reader.releaseLock();}
}
const byIdentity=(db,callId,requestId)=>db.prepare('SELECT '+select+' FROM inquiries WHERE callId=? AND requestId=? AND test=1').bind(callId,requestId).first();
function canonical(input,role,now){try{return normalize(input,role,now)}catch(error){throw new RequestError(error.message)}}
function requireSame(row,values,source){
  if(row.source!==source||row.department!==values.department||row.schemaVersion!==values.schemaVersion||Object.keys(fields).some(k=>row[k]!==values[k]))
    throw new RequestError('Idempotency key already used for a different inquiry',409);
  return row;
}
async function save(db,input,role,callId,requestId,source){
  if(typeof callId!=='string'||!callId.trim()||callId.length>128||typeof requestId!=='string'||!requestId.trim()||requestId.length>128)throw new RequestError('Missing request identity');
  if(source==='inbound_phone'&&callId==='manual-qa')throw new RequestError('Invalid call identity');
  const previous=await byIdentity(db,callId,requestId);
  if(previous)return requireSame(previous,canonical(input,role,new Date(previous.receivedAtUtc)),source);
  const values=canonical(input,role,new Date());
  const row={...values,id:crypto.randomUUID(),source,callId,requestId,receivedAtUtc:new Date().toISOString(),status:'pending',test:1,marketingConsent:0};
  await db.prepare('INSERT INTO inquiries ('+select+') VALUES ('+columns.map(()=>'?').join(',')+') ON CONFLICT(callId,requestId) DO NOTHING').bind(...columns.map(c=>row[c]??null)).run();
  const saved=await byIdentity(db,callId,requestId);
  if(!saved)throw Error('Missing saved inquiry');
  return requireSame(saved,values,source);
}
async function list(db,url){
  const clauses=['test=1'], v=[];
  const allowed=['inquiryType','customerType','department','status','callerCity','offerInterest','offset'];
  for(const k of url.searchParams.keys())if(!allowed.includes(k)||url.searchParams.getAll(k).length!==1)throw new RequestError('Invalid inquiry filter');
  for(const [key,choices] of [['inquiryType',types],['customerType',fields.customerType.choices],['department',Object.keys(groups).filter(x=>x!=='no_record')],['status',statuses],['callerCity',fields.callerCity.choices],['offerInterest',fields.offerInterest.choices]]){
    const val=url.searchParams.get(key);if(val){if(!choices.includes(val))throw new RequestError('Invalid filter '+key);clauses.push('"'+key+'"=?');v.push(val)}
  }
  const rawOffset=url.searchParams.get('offset')??'0',offset=Number(rawOffset);
  if(!/^\d+$/.test(rawOffset)||!Number.isSafeInteger(offset)||offset>100000)throw new RequestError('Invalid inquiry offset');
  const count=await db.prepare('SELECT COUNT(*) as total FROM inquiries WHERE '+clauses.join(' AND ')).bind(...v).first();
  const {results}=await db.prepare('SELECT '+select+' FROM inquiries WHERE '+clauses.join(' AND ')+' ORDER BY receivedAtUtc DESC,id DESC LIMIT 100 OFFSET ?').bind(...v,offset).all();
  return {rows:results,total:count.total,offset,limit:100};
}
async function reports(db){
  const out={};
  for(const key of ['inquiryType','customerType','department','status','callerCity','offerInterest','meetingPreference','urgency','preferredCallbackDate']){
    const {results}=await db.prepare('SELECT COALESCE("'+key+'",\'Unknown\') AS label, COUNT(*) AS count FROM inquiries WHERE test=1 GROUP BY 1 ORDER BY count DESC,label').all();out[key]=results;
  }
  const x=await db.prepare('SELECT COUNT(*) AS total,COALESCE(SUM(callbackPermission),0) AS callbacks FROM inquiries WHERE test=1').first();
  return {...x,breakdowns:out};
}
export default {async fetch(req,env){
  const u=new URL(req.url),path=u.pathname;
  if(req.method==='GET'&&(path==='/'||path==='/inquiries')){
    return new Response(page(),{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
  }
  if(req.method==='GET'&&path==='/health')return json({status:'qa',schemaVersion,liveIntake:false,configured:configured(env)});
  if(!env.DB)return json({error:'Database unavailable'},503);
  if(!configured(env))return json({error:'QA service not configured'},503);
  const admin=matches(req.headers.get('Authorization'),'Bearer '+(env.ADMIN_SECRET||''))&&typeof env.ADMIN_SECRET==='string'&&env.ADMIN_SECRET.length>=32;
  try{
    if(path==='/vapi'&&req.method==='POST'){
      if(!matches(req.headers.get('X-Vapi-Secret'),env.VAPI_SECRET))return json({error:'Unauthorized'},401);
      const b=await body(req),m=b.message;
      const assistantId=m?.assistant?.id??m?.call?.assistantId;
      const role=typeof assistantId==='string'&&Object.hasOwn(ids,assistantId)?ids[assistantId]:null;
      if(!role||m?.type!=='tool-calls'||typeof m?.call?.id!=='string'||!m.call.id.trim()||m.call.id.length>128||m.call.id==='manual-qa'||(m.assistant?.id!=null&&m.call.assistantId!=null&&m.assistant.id!==m.call.assistantId)||!Array.isArray(m.toolCallList)||!m.toolCallList.length||m.toolCallList.length>10||m.toolCallList.some(t=>!t||typeof t.id!=='string'||!t.id.trim()||t.id.length>128)||new Set(m.toolCallList.map(t=>t.id)).size!==m.toolCallList.length)return json({error:'Invalid call'},400);
      const results=[];
      for(const t of m.toolCallList){
        try{
          if(t.function?.name!=='sparksprint_save_inquiry_v3')throw new RequestError('Unknown tool');
          let a=t.function.arguments;
          if(typeof a==='string'){try{a=JSON.parse(a)}catch{throw new RequestError('Invalid tool arguments')}}
          const row=await save(env.DB,a,role,m.call?.id,t.id,'inbound_phone');
          results.push({toolCallId:t.id,result:JSON.stringify({status:'SAVED_QA',reference:row.id,confirmed:false})});
        }catch(e){results.push({toolCallId:t.id,result:JSON.stringify({status:'REJECTED',reason:e instanceof RequestError?e.message:'QA storage unavailable; retry the same tool request'})})}
      }
      return json({results});
    }
    if(!path.startsWith('/api/'))return json({error:'Not found'},404);
    if(!admin)return json({error:'Unauthorized'},401);
    if(path==='/api/notification-settings'&&req.method==='GET')return json(await getSettings(env));
    if(path==='/api/notification-settings'&&req.method==='PUT')return json(await saveSettings(env,await body(req)));
    if(path==='/api/dashboard'&&req.method==='GET')return json(await dashboard(env.DB));
    const followupMatch=path.match(/^\/api\/inquiries\/([^/]+)\/followups$/);
    if(followupMatch&&req.method==='GET'){const rows=await history(env.DB,followupMatch[1]);return rows===null?json({error:'Inquiry not found'},404):json({rows,outcomes});}
    if(followupMatch&&req.method==='POST'){const row=await logFollowup(env.DB,followupMatch[1],await body(req),req.headers.get('Idempotency-Key'));return row?json({row},201):json({error:'Inquiry not found'},404);}
    if(path==='/api/audit'&&req.method==='GET')return json(await readAudit(env.DB,u));
    if(path==='/api/openapi'&&req.method==='GET')return json(openapi());
    if(path==='/api/schema'&&req.method==='GET')return json({schemaVersion,fields,groups,statuses});
    if(path==='/api/inquiries'&&req.method==='GET')return json(await list(env.DB,u));
    if(path==='/api/reports'&&req.method==='GET')return json(await reports(env.DB));
    if(path==='/api/inquiries'&&req.method==='POST'){
      const b=await body(req);const requestId=req.headers.get('Idempotency-Key');
      const row=await save(env.DB,b,'admin','manual-qa',requestId,'manual_qa');
      return json({status:'SAVED_QA',row},201);
    }
    const inquiryMatch=path.match(/^\/api\/inquiries\/([^/]+)$/);
    if(inquiryMatch&&req.method==='GET'){
      const data=await env.DB.prepare('SELECT '+select+", (SELECT MAX(seq) FROM inquiry_audit WHERE entity_type='inquiry' AND entity_id=inquiries.id) AS revision FROM inquiries WHERE id=? AND test=1").bind(inquiryMatch[1]).first();
      if(!data)return json({error:'Inquiry not found'},404);
      const {revision,...row}=data;
      if(!Number.isSafeInteger(revision)||revision<1)throw Error('Missing inquiry audit revision');
      return json({row,revision});
    }
    if(inquiryMatch&&req.method==='PATCH'){
      const id=inquiryMatch[1],b=await body(req);
      if(Object.keys(b).length!==2||!statuses.includes(b.status)||!Number.isSafeInteger(b.expectedRevision)||b.expectedRevision<1)throw new RequestError('Status and current inquiry revision required');
      // The revision covers status and follow-up audit activity. Compare the durable
      // value again inside the UPDATE to close the read/write race and ABA window.
      const before=await env.DB.prepare("SELECT status,(SELECT MAX(seq) FROM inquiry_audit WHERE entity_type='inquiry' AND entity_id=inquiries.id) AS revision FROM inquiries WHERE id=? AND test=1").bind(id).first();
      if(!before)return json({error:'Inquiry not found'},404);
      if(!Number.isSafeInteger(before.revision)||before.revision<1)throw Error('Missing inquiry audit revision');
      if(before.revision!==b.expectedRevision)throw new RequestError('Inquiry changed since review. Close and reopen the detail before saving.',409);
      if(before.status===b.status)return json({updated:0});
      const changed=await env.DB.prepare("UPDATE inquiries SET status=? WHERE id=? AND test=1 AND status<>? AND (SELECT MAX(seq) FROM inquiry_audit WHERE entity_type='inquiry' AND entity_id=inquiries.id)=?").bind(b.status,id,b.status,b.expectedRevision).run();
      if(changed.meta?.changes!==1)throw new RequestError('Inquiry changed since review. Close and reopen the detail before saving.',409);
      return json({updated:1});
    }
    return json({error:'Not found'},404);
  }catch(e){return e instanceof RequestError?json({error:'Request could not be completed',detail:e.message},e.status):json({error:'QA service could not complete the request'},500)}
}};
