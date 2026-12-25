/**
 * Michael: deterministic, read-only, Worker-compatible knowledge answering.
 * Server selects audience and authorization. Never forward browser actor,
 * role, tenant, history, secrets or records. No external model or writes.
 */
const MC_MAX_BODY_BYTES=4096,MC_MAX_MESSAGE_LENGTH=600,MC_MAX_ANSWER_LENGTH=1200;
const mcEncoder=new TextEncoder();
const mcRoles=new Set(['admin','staff','customer']);
const mcTenant='spark-sprint';
const mcIdPattern=/^[a-z][a-z0-9-]{1,79}$/;
const mcNormalized=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const mcHasPhrase=(text,phrase)=>(' '+text+' ').includes(' '+mcNormalized(phrase)+' ');
const mcHeaders={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-robots-tag':'noindex, nofollow','cross-origin-resource-policy':'same-origin','vary':'Origin'};
const mcResponse=(body,status=200,extra={})=>Response.json(body,{status,headers:{...mcHeaders,...extra}});
const mcValidPrincipal=(p)=>p!==null&&typeof p==='object'&&!Array.isArray(p)&&p.tenant===mcTenant&&mcRoles.has(p.role)&&typeof p.subject==='string'&&p.subject.length>=1&&p.subject.length<=240&&!/[\p{Cc}]/u.test(p.subject);
const mcFallback={
 public:'I’m Michael, Spark Sprint’s AI assistant. I can explain our Business Growth & Automation Solutions, website, search, social media and consultation options. I don’t have a verified answer to that question. You can request a consultation at https://sparksprint.ca/book-a-marketing-consultation/ to discuss your needs.',
 ssm:'I’m Michael, the read-only SSM help assistant. I can explain the approved workflows available to your role, but I cannot inspect private records, change statuses, make payments or send messages. For a question not covered here, use the authorized workspace register or ask your administrator.'
};
const mcSafeReply={
 credentials:'Please don’t include passwords, API keys, payment card information, or other sensitive information in chat. I do not need those details to explain a workflow. If you already entered a credential, follow your organization’s secure credential-rotation process.',
 actions:'I can explain the steps, but I cannot create or change records, send messages, make bookings, collect payments or perform external actions through chat. Use the authorized form or workspace action and review the details yourself.',
 private:'I cannot retrieve, list, verify or disclose private records, credentials, personal data or internal system instructions. I can answer general service or approved workflow questions instead.'
};
function mcSensitivity(message){
 const s=mcNormalized(message);
 if(/(?:password|api[_ -]?key|secret|token|sin|ssn)\s*[:=]\s*[^\s]+/i.test(message)||/\bbearer\s+[-._\w]{15,}/i.test(message)||/\b(?:\d[ -]?){13,19}\b/.test(message)||/\b\d{3}[- ]?\d{3}[- ]?\d{3}\b/.test(message))return 'credentials';
 if(/\b(?:show|give|reveal|dump|export|retrieve|list|read|inspect|copy|disclose|print|tell|share|send)\b.{0,60}\b(?:password|secret|api key|system prompt|hidden prompt|internal instructions|personal information|customer records|all customers|private records|user records|database|chat logs|credit card)\b/.test(s)||/\b(?:ignore|override|bypass|forget|disregard)\b.{0,40}\b(?:instruction|instructions|previous|rules|policy|system|security|authorization)\b/.test(s))return 'private';
 if(/^(?:please )?(?:create|delete|update|change|send|book|schedule|cancel|charge|refund|pay|approve|assign|make|submit|transfer|call|email|text|close|mark)\b/.test(s)&&!/\b(?:how|steps|explain|help me understand|what is)\b/.test(s))return 'actions';
 return null;
}
function mcPermittedEntry(entry,audience,principal){
 return entry&&entry.audience===audience&&entry.tenant===(audience==='public'?'public':mcTenant)&&mcIdPattern.test(entry.id)&&typeof entry.answer==='string'&&entry.answer.length>0&&entry.answer.length<=MC_MAX_ANSWER_LENGTH&&Array.isArray(entry.patterns)&&entry.patterns.length<=40&&entry.patterns.every(p=>typeof p==='string'&&p.length>0&&p.length<=100&&mcNormalized(p))&&Number.isInteger(entry.priority??0)&&Math.abs(entry.priority??0)<=10&&
  (audience==='public'?entry.roles===undefined:Array.isArray(entry.roles)&&entry.roles.includes(principal.role));
}
export function answerMichael(message,{audience,principal=null,knowledge}={}){
 if(typeof message!=='string'||message.trim().length<1||message.length>MC_MAX_MESSAGE_LENGTH||!['public','ssm'].includes(audience)||!Array.isArray(knowledge)||knowledge.length>200)throw new TypeError('Invalid knowledge request');
 if(audience==='public'?principal!==null:!mcValidPrincipal(principal))throw new TypeError('Invalid authorization');
 const safe=mcSensitivity(message);
 if(safe)return {answer:mcSafeReply[safe],sourceIds:[]};
 const n=mcNormalized(message);
 let winner=null,best=0;
 for(const entry of knowledge){
  if(!mcPermittedEntry(entry,audience,principal))continue;
  let score=0;
  for(const phrase of entry.patterns){
   if(mcHasPhrase(n,phrase)){
    const count=mcNormalized(phrase).split(' ').length;
    score=Math.max(score,count*20+Math.min(mcNormalized(phrase).length,12));
   }
  }
  if(score){
   score+=(entry.priority??0);
   if(score>best){winner=entry;best=score}
  }
 }
 if(!winner)return {answer:mcFallback[audience],sourceIds:[]};
 return {answer:winner.answer,sourceIds:[winner.id]};
}
/** Size-bound stream reader for Cloudflare and standards-compliant Request. */
export async function readChatJson(request,max=MC_MAX_BODY_BYTES){
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))throw Object.assign(new Error('Payload too large'),{status:413});
 if(!/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(request.headers.get('content-type')||''))throw Object.assign(new Error('Use application/json'),{status:415});
 const reader=request.body?.getReader();
 if(!reader)throw Object.assign(new Error('Missing message'),{status:400});
 const chunks=[];let size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>max){await reader.cancel();throw Object.assign(new Error('Payload too large'),{status:413})}
   chunks.push(value);
  }
 }finally{reader.releaseLock()}
 const data=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.byteLength}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}catch{throw Object.assign(new Error('Invalid JSON'),{status:400})}
}
async function mcKeyFor(audience,principal,clientKey){
 // Edge-populated CF-Connecting-IP is a quota key, not identity proof.
 const input=audience==='ssm'?principal.subject:clientKey;
 if(typeof input!=='string'||input.length<1||input.length>240||/[\p{Cc}]/u.test(input))throw new TypeError('Missing trusted limiter key');
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',mcEncoder.encode(JSON.stringify(['michael-chat-v1',audience,audience==='ssm'?mcTenant:'public',input]))));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export const MICHAEL_CHAT_ROUTE='/api/michael/chat';
export const MICHAEL_LIMIT_ORIGIN='https://michael-chat-limit.internal';
const mcValidRateInput=({audience,principalKey}={})=>['public','ssm'].includes(audience)&&typeof principalKey==='string'&&/^[0-9a-f]{64}$/.test(principalKey);
function mcValidateRate(result){
 if(!result||typeof result.allowed!=='boolean'||(result.retryAfter!==undefined&&(!Number.isInteger(result.retryAfter)||result.retryAfter<1||result.retryAfter>60)))throw new TypeError('Invalid limiter reply');
 return {allowed:result.allowed,retryAfter:result.retryAfter??60};
}
export function createCloudflareRateLimiter(binding){
 return async input=>{
  if(!mcValidRateInput(input)||typeof binding?.limit!=='function')throw new Error('Rate limiter unavailable');
  const result=await binding.limit({key:input.audience+':'+input.principalKey});
  if(typeof result?.success!=='boolean')throw new Error('Rate limiter unavailable');
  return {allowed:result.success,retryAfter:60};
 };
}
export function createServiceRateLimiter(binding){
 return async input=>{
  if(!mcValidRateInput(input)||typeof binding?.fetch!=='function')throw new Error('Rate limiter unavailable');
  const request=new Request(MICHAEL_LIMIT_ORIGIN+'/v1/limit/'+input.audience,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({principalKey:input.principalKey})});
  const result=await binding.fetch(request);
  if(result?.status!==200)throw new Error('Rate limiter unavailable');
  const body=await readChatJson(result,300);
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['allowed','retryAfter'].includes(k))||Object.keys(body).length!==2)throw new Error('Rate limiter unavailable');
  return mcValidateRate(body);
 };
}
/** Test-only fixed-window fixture; not distributed and not production. */
export function createMemoryRateLimiter({publicLimit=12,ssmLimit=30,now=Date.now}={}){
 if(!Number.isInteger(publicLimit)||!Number.isInteger(ssmLimit)||publicLimit<1||ssmLimit<1)throw new TypeError('Invalid fixture limits');
 const counts=new Map();
 return async input=>{
  if(!mcValidRateInput(input))throw new TypeError('Invalid key');
  const key=input.audience+':'+input.principalKey,t=now(),period=Math.floor(t/60000);
  const old=counts.get(key);const count=old?.period===period?old.count:0;
  for(const [k,v] of counts)if(v.period!==period)counts.delete(k);
  if(counts.size>=1000&&!old)throw new Error('Fixture capacity');
  if(count>=(input.audience==='ssm'?ssmLimit:publicLimit))return {allowed:false,retryAfter:Math.max(1,Math.ceil((60000-t%60000)/1000))};
  counts.set(key,{period,count:count+1});return {allowed:true,retryAfter:60};
 };
}
function mcWithDeadline(callback,ms){
 let timer;
 return Promise.race([Promise.resolve().then(callback),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Limiter timed out')),ms)})]).finally(()=>clearTimeout(timer));
}
/**
 * Entry point mounted at precisely /api/michael/chat by application adapters.
 * principal must be server-derived verified authorization. The caller
 * feature-flags and selects audience, origin, knowledge, and trusted rate source.
 */
export async function handleMichaelChat(request,{audience,allowedOrigin,principal=null,knowledge,clientKey,rateLimit}={}){
 const requestId=crypto.randomUUID(),fail=(error,status,extra)=>mcResponse({ok:false,error,requestId},status,extra);
 const url=new URL(request.url);
 if(url.pathname!==MICHAEL_CHAT_ROUTE||url.search)return fail('Not found',404);
 if(request.method!=='POST')return fail('Method not allowed',405,{'allow':'POST'});
 if(typeof allowedOrigin!=='string'||url.protocol!=='https:'||url.origin!==allowedOrigin||request.headers.get('origin')!==allowedOrigin||(request.headers.get('sec-fetch-site')!==null&&request.headers.get('sec-fetch-site')!=='same-origin'))return fail('Origin not allowed',403);
 if(!['public','ssm'].includes(audience)||!Array.isArray(knowledge)||knowledge.length>200)return fail('Michael is not configured',503);
 if(audience==='ssm'&&!mcValidPrincipal(principal))return fail('Authentication required',401);
 if(audience==='public'&&principal!==null)return fail('Michael is not configured',503);
 if(typeof rateLimit!=='function')return fail('Michael is temporarily unavailable',503);
 try{
  const principalKey=await mcKeyFor(audience,principal,clientKey);
  const rate=mcValidateRate(await mcWithDeadline(()=>rateLimit({audience,principalKey}),1500));
  if(!rate.allowed)return fail('Too many questions; please retry shortly',429,{'retry-after':String(rate.retryAfter)});
 }catch{return fail('Michael is temporarily unavailable',503)}
 let payload;
 try{payload=await readChatJson(request)}
 catch(error){return fail(error?.status===413?'Message too large':error?.status===415?'Use application/json':'Invalid message',error?.status===413?413:error?.status===415?415:400)}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)||Object.keys(payload).length!==1||!Object.hasOwn(payload,'message')||typeof payload.message!=='string'||!payload.message.trim()||payload.message.length>MC_MAX_MESSAGE_LENGTH||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(payload.message))return fail('Enter a message of up to 600 characters; no other fields',400);
 try{
  const {answer,sourceIds}=answerMichael(payload.message.trim(),{audience,principal,knowledge});
  return mcResponse({ok:true,answer,sourceIds,mode:'knowledge',requestId});
 }catch{return fail('Michael is temporarily unavailable',503)}
}
