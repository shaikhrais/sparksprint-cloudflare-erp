import {fields, groups, types, statuses, ids, normalize, schemaVersion} from './contract.mjs';
import {page} from './ui.mjs';
import {channelList,addChannelFixture} from './channels.mjs';
import {getSettings,saveSettings} from './settings.mjs';
import {dashboard,history,logFollowup,outcomes} from './followups.mjs';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const json=(x,status=200)=>Response.json(x,{status,headers});
const columns=['id','schemaVersion','source','callId','requestId','receivedAtUtc','department','status','test','marketingConsent',...Object.keys(fields)];
const select=columns.map(x=>'"'+x+'"').join(',');
const matches=(value,secret)=>typeof secret==='string'&&secret.length>=32&&value===secret;
async function body(req){const raw=await req.text();if(raw.length>32000)throw Error('Payload too large');return JSON.parse(raw)}
async function save(db,input,role,callId,requestId,source){
  if(typeof callId!=='string'||!callId||callId.length>128||typeof requestId!=='string'||!requestId||requestId.length>128)throw Error('Missing request identity');
  const values=normalize(input,role);
  const row={...values,id:crypto.randomUUID(),source,callId,requestId,receivedAtUtc:new Date().toISOString(),status:'pending',test:1,marketingConsent:0};
  await db.prepare('INSERT INTO inquiries ('+select+') VALUES ('+columns.map(()=>'?').join(',')+') ON CONFLICT(callId,requestId) DO NOTHING').bind(...columns.map(c=>row[c]??null)).run();
  return await db.prepare('SELECT '+select+' FROM inquiries WHERE callId=? AND requestId=?').bind(callId,requestId).first();
}
async function list(db,url){
  const clauses=['test=1'], v=[];
  for(const [key,choices] of [['inquiryType',types],['customerType',fields.customerType.choices],['department',Object.keys(groups).filter(x=>x!=='no_record')],['status',statuses],['callerCity',fields.callerCity.choices],['offerInterest',fields.offerInterest.choices]]){
    const val=url.searchParams.get(key);if(val){if(!choices.includes(val))throw Error('Invalid filter '+key);clauses.push('"'+key+'"=?');v.push(val)}
  }
  const count=await db.prepare('SELECT COUNT(*) as total FROM inquiries WHERE '+clauses.join(' AND ')).bind(...v).first();
  const offset=Math.max(0,Math.min(100000,Number.parseInt(url.searchParams.get('offset')||'0',10)||0));
  const {results}=await db.prepare('SELECT '+select+' FROM inquiries WHERE '+clauses.join(' AND ')+' ORDER BY receivedAtUtc DESC LIMIT 100 OFFSET ?').bind(...v,offset).all();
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
  if(req.method==='GET'&&path==='/health')return json({status:'qa',schemaVersion,liveIntake:false,configured:!!(env.DB&&env.VAPI_SECRET&&env.ADMIN_SECRET)});
  if(!env.DB)return json({error:'Database unavailable'},503);
  const admin=matches(req.headers.get('Authorization'),'Bearer '+(env.ADMIN_SECRET||''))&&typeof env.ADMIN_SECRET==='string'&&env.ADMIN_SECRET.length>=32;
  try{
    if(path==='/vapi'&&req.method==='POST'){
      if(!matches(req.headers.get('X-Vapi-Secret'),env.VAPI_SECRET))return json({error:'Unauthorized'},401);
      const b=await body(req),m=b.message;
      const role=ids[m?.assistant?.id??m?.call?.assistantId];
      if(!role||m?.type!=='tool-calls'||!Array.isArray(m.toolCallList)||m.toolCallList.length>10)return json({error:'Invalid call'},400);
      const results=[];
      for(const t of m.toolCallList){
        try{
          if(t.function?.name!=='sparksprint_save_inquiry_v3')throw Error('Unknown tool');
          const a=typeof t.function.arguments==='string'?JSON.parse(t.function.arguments):t.function.arguments;
          const row=await save(env.DB,a,role,m.call?.id,t.id,'inbound_phone');
          results.push({toolCallId:t.id,result:JSON.stringify({status:'SAVED_QA',reference:row.id,confirmed:false})});
        }catch(e){results.push({toolCallId:t.id,result:JSON.stringify({status:'REJECTED',reason:e.message})})}
      }
      return json({results});
    }
    if(!path.startsWith('/api/'))return json({error:'Not found'},404);
    if(!admin)return json({error:'Unauthorized'},401);
    if(path==='/api/notification-settings'&&req.method==='GET')return json(await getSettings(env));
    if(path==='/api/notification-settings'&&req.method==='PUT')return json(await saveSettings(env,await body(req)));
    if(path==='/api/dashboard'&&req.method==='GET')return json(await dashboard(env.DB));
    // Existing Vapi records are QA-only, read-only, and separate from the structured intake table.
    if(path==='/api/channels'&&req.method==='GET')return json(await channelList(env.DB));
    if(path==='/api/channels'&&req.method==='POST')return json({row:await addChannelFixture(env.DB,await body(req),req.headers.get('Idempotency-Key'))},201);
    if(path==='/api/vapi-qa-records'&&req.method==='GET'){
      const {results}=await env.DB.prepare(`SELECT id,module,status,created_at,
        json_extract(data,'$.reference') AS reference,
        CASE WHEN module='leads' THEN json_extract(data,'$.business') END AS business,
        CASE WHEN module='leads' THEN json_extract(data,'$.notes') END AS notes,
        CASE WHEN module='leads' THEN json_extract(data,'$.contactPermission') END AS contactPermission,
        CASE WHEN module='workflows' THEN json_extract(data,'$.title') END AS title,
        CASE WHEN module='workflows' THEN json_extract(data,'$.dueDate') END AS dueDate
        FROM suite_records WHERE created_by='system:vapi-qa' AND module IN ('leads','workflows')
        AND json_valid(data) AND ((module='leads' AND json_extract(data,'$.source')='Vapi QA')
          OR (module='workflows' AND json_extract(data,'$.kind')='followup'))
        ORDER BY created_at DESC,id DESC LIMIT 100`).all();
      return json({mode:'QA TEST ONLY',readOnly:true,rows:results});
    }
    const followupMatch=path.match(/^\/api\/inquiries\/([^/]+)\/followups$/);
    if(followupMatch&&req.method==='GET'){const rows=await history(env.DB,followupMatch[1]);return rows===null?json({error:'Inquiry not found'},404):json({rows,outcomes});}
    if(followupMatch&&req.method==='POST'){const row=await logFollowup(env.DB,followupMatch[1],await body(req),req.headers.get('Idempotency-Key'));return row?json({row},201):json({error:'Inquiry not found'},404);}
    if(path==='/api/schema'&&req.method==='GET')return json({schemaVersion,fields,groups,statuses});
    if(path==='/api/inquiries'&&req.method==='GET')return json(await list(env.DB,u));
    if(path==='/api/reports'&&req.method==='GET')return json(await reports(env.DB));
    if(path==='/api/inquiries'&&req.method==='POST'){
      const b=await body(req);const requestId=req.headers.get('Idempotency-Key');
      const row=await save(env.DB,b,'admin','manual-qa',requestId,'manual_qa');
      return json({status:'SAVED_QA',row},201);
    }
    if(path.startsWith('/api/inquiries/')&&req.method==='PATCH'){
      const id=path.slice('/api/inquiries/'.length),b=await body(req);
      if(!statuses.includes(b.status))throw Error('Invalid status');
      const changed=await env.DB.prepare('UPDATE inquiries SET status=? WHERE id=? AND test=1').bind(b.status,id).run();
      return json({updated:changed.meta?.changes??0});
    }
    return json({error:'Not found'},404);
  }catch(e){return json({error:'Request could not be completed',detail:e.message},400)}
}};
