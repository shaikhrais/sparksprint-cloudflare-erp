// Server-side integration boundary. Deliberately fail closed without a verified ERP adapter.
import {OFFER_IDS} from './offers.mjs';
import {inquiryTypes} from './intake.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const json=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function makeIntakeHandler({origin,persist,authorize}){
 // `authorize(req)` must be the deployed spam/rate-limit guard; `persist` must be the existing ERP's atomic insert/get service.
 return async function handle(req){
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(typeof persist!=='function'||typeof authorize!=='function'||typeof origin!=='string')return json({error:'Intake unavailable'},503);
  if(req.headers.get('Origin')!==origin)return json({error:'Invalid request origin'},403);
  if(!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return json({error:'Invalid content type'},415);
  const rawRequestId=req.headers.get('Idempotency-Key');if(!uuid.test(rawRequestId||''))return json({error:'Invalid request identity'},400);
  const requestId=rawRequestId.toLowerCase();
  try{if(!await authorize(req))return json({error:'Request not accepted'},429)}catch{return json({error:'Intake unavailable'},503)}
  let b;try{
   const reader=req.body?.getReader();if(!reader)return json({error:'Missing body'},400);const decoder=new TextDecoder();let raw='',length=0;
   while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>8192){await reader.cancel();return json({error:'Request too large'},413)}raw+=decoder.decode(value,{stream:true})}raw+=decoder.decode();b=JSON.parse(raw);
  }catch{return json({error:'Invalid request'},400)}
  if(b?.offerId!==undefined&&(!OFFER_IDS.includes(b.offerId)||b.type!=='service_inquiry'))return json({error:'Invalid offer'},400);
  const f=b?.fields;if(!inquiryTypes.includes(b?.type)||!f||Array.isArray(f)||Object.keys(b).some(k=>!['type','fields','offerId'].includes(k))||Object.keys(f).some(k=>!['name','phone','email','website','message','permission'].includes(k))||f.permission!==true)return json({error:'Invalid inquiry or missing permission'},400);
  const limits={name:100,phone:25,email:200,website:300,message:1000};const fields={};for(const [k,max] of Object.entries(limits)){const value=f[k]??'';if(typeof value!=='string'||value.length>max)return json({error:'Invalid field'},400);fields[k]=value.trim()}
  if(!fields.name||!/^[+\d\s().-]+$/.test(fields.phone)||fields.phone.replace(/\D/g,'').length<7||fields.phone.replace(/\D/g,'').length>15)return json({error:'Name and valid phone required'},400);
  if(fields.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))return json({error:'Invalid email'},400);
  if(fields.website){try{const u=new URL(fields.website);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error()}catch{return json({error:'Invalid website'},400)}}
  if(b.type==='free_audit'&&!fields.website)return json({error:'Website required'},400);
  fields.permission=true;
  try{const saved=await persist({requestId,type:b.type,fields,...(b.offerId?{offerId:b.offerId}:{}),source:'web',marketingConsent:false});
   if(saved?.conflict===true)return json({error:'Request conflicts with an earlier inquiry'},409);
   if(saved?.status!=='SAVED'||!saved.reference||!/^cv_[a-f0-9]{32}$/.test(saved.conversionId||''))return json({error:'No confirmed CRM save'},503);
   return json({status:'SAVED',reference:saved.reference,conversionId:saved.conversionId},201);
  }catch{return json({error:'Intake unavailable'},503)}
 };
}
