// The standalone synthetic inquiry Worker contract; no production provider URLs or secrets.
import {fields,groups,types,statuses,ids,schemaVersion} from './contract.mjs';
import {outcomes} from './followups.mjs';
const string={type:'string'},integer={type:'integer'},bool={type:'boolean'},nullableString={type:['string','null']};
const ref=name=>({$ref:'#/components/schemas/'+name});
const list=items=>({type:'array',items});
const obj=(properties,required=Object.keys(properties),additionalProperties=false)=>({type:'object',properties,required,additionalProperties});
const en=items=>({type:'string',enum:items});
const nullableEnum=items=>({enum:[...items,null]});
const dept=Object.keys(groups).filter(x=>x!=='no_record');
const inputProps={consent:{const:true}};
const recordProps={};
for(const [key,f] of Object.entries(fields)){
 if(f.boolean){inputProps[key]={enum:[true,false,'yes','no','unknown','',null]};recordProps[key]={type:'integer',enum:[0,1]};continue;}
 if(key==='inquiryType'){inputProps[key]=en(types.filter(x=>x!=='wrong_number_spam'));recordProps[key]=inputProps[key];continue;}
 inputProps[key]=f.choices?{enum:[...f.choices,'',null]}:f.fixture?{enum:[f.fixture,'',null]}:{type:['string','null'],maxLength:200};
 recordProps[key]=f.choices?nullableEnum(f.choices):nullableString;
}
const schemas={
 Error:obj({error:string,detail:string},['error']),
 Health:obj({status:{const:'qa'},schemaVersion:{const:schemaVersion},liveIntake:{const:false},configured:bool}),
 InquiryInput:obj(inputProps,['consent','inquiryType']),
 Inquiry:obj({id:string,schemaVersion:{const:schemaVersion},source:en(['inbound_phone','manual_qa']),callId:string,requestId:string,receivedAtUtc:string,department:en(dept),status:en(statuses),test:{const:1},marketingConsent:{const:0},...recordProps}),
 InquiryResult:obj({status:{const:'SAVED_QA'},row:ref('Inquiry')}),
 InquiryDetail:obj({row:ref('Inquiry'),revision:{type:'integer',minimum:1,description:'Latest durable inquiry audit sequence at the same read snapshot.'}}),
 InquiryList:obj({rows:list(ref('Inquiry')),total:integer,offset:integer,limit:{const:100}}),
 StatusInput:obj({status:en(statuses),expectedRevision:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER}}),
 StatusResult:obj({updated:{enum:[0,1]}}),
 FollowupInput:obj({outcome:en(outcomes),expectedRevision:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER}}),
 Followup:obj({id:string,outcome:en(outcomes),created_at:string}),
 FollowupHistory:obj({rows:list(ref('Followup')),outcomes:list(en(outcomes))}),
 FollowupResult:obj({row:ref('Followup')}),
 NotificationInput:obj({ownerEmail:string,ownerWhatsapp:string,emailRequested:bool,ownerWhatsappRequested:bool,clientWhatsappRequested:bool,expectedRevision:{type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER}}),
 Notification:obj({ownerEmail:string,ownerWhatsapp:string,emailRequested:bool,ownerWhatsappRequested:bool,clientWhatsappRequested:bool,updatedAt:nullableString,deliveryEnabled:{const:false},revision:{type:'integer',minimum:0}}),
 Dashboard:obj({today:string,summary:obj(Object.fromEntries(['total','newInquiries','inProgress','completed','overdue','dueToday','last7Days'].map(k=>[k,integer]))),rows:list(obj({id:string,callerName:nullableString,preferredCallbackNumber:nullableString,preferredCallbackDate:nullableString,preferredCallbackTime:nullableString,callbackTimezone:nullableString,inquiryType:en(types),department:en(dept),urgency:nullableString,status:en(statuses),receivedAtUtc:string})),limit:{const:100},liveIntake:{const:false}}),
 Report:obj({total:integer,callbacks:integer,breakdowns:obj(Object.fromEntries(['inquiryType','customerType','department','status','callerCity','offerInterest','meetingPreference','urgency','preferredCallbackDate'].map(k=>[k,list(obj({label:string,count:integer}))])))}),
 FieldSchema:obj({schemaVersion:{const:schemaVersion},fields:{type:'object'},groups:{type:'object'},statuses:list(en(statuses))}),
 AuditEvent:obj({seq:integer,entity_type:en(['inquiry','notification_settings']),entity_id:string,action:en(['baseline','created','status_changed','followup_recorded','settings_changed']),actor_scope:en(['qa_admin','qa_vapi','migration_snapshot']),source:nullableEnum(['inbound_phone','manual_qa']),department:nullableEnum(dept),previous_status:nullableEnum(statuses),status:nullableEnum(statuses),outcome:nullableEnum(outcomes),related_id:nullableString,recorded_at_utc:string}),
 AuditList:obj({rows:list(ref('AuditEvent')),limit:{type:'integer',minimum:1,maximum:100},nextBefore:{type:['integer','null']}}),
 VapiInput:obj({message:obj({type:{const:'tool-calls'},assistant:obj({id:en(Object.keys(ids))},['id'],true),call:obj({id:{type:'string',minLength:1,maxLength:128},assistantId:en(Object.keys(ids))},['id'],true),toolCallList:{type:'array',minItems:1,maxItems:10,items:obj({id:{type:'string',minLength:1,maxLength:128},function:obj({name:string,arguments:{anyOf:[{type:'object'},string]}},['name'],true)},['id'],true)}},['type','call','toolCallList'],true)},['message'],true),
 VapiResult:obj({results:list(obj({toolCallId:string,result:{type:'string',description:'JSON-encoded per-tool SAVED_QA reference (confirmed:false) or REJECTED reason. A rejected tool does not imply an HTTP error.'}}))}),
 OpenAPIDocument:obj({openapi:string,info:{type:'object'},servers:list({type:'object'}),paths:{type:'object'},components:{type:'object'}},['openapi','info','paths','components'],true)
};
const success=(schema,description='Success')=>({description,content:{'application/json':{schema:typeof schema==='string'?ref(schema):schema}}});
const html={description:'QA staff shell; no record data or token embedded',content:{'text/html':{schema:string}}};
const fail={400:'Invalid request',401:'Unauthorized',404:'Not found',409:'Conflicting idempotency key or stale inquiry revision',413:'Payload exceeds 32 KB UTF-8',503:'QA service not configured',500:'Unexpected QA storage error'};
const op=(operationId,schema,{code=200,security='AdminBearer',body,errors=[401,503,500],parameters,description}={})=>{
 const responses={[code]:schema==='html'?html:success(schema)};
 for(const status of errors)responses[status]=success('Error',fail[status]);
 return {operationId,...(description?{description}:{}),security:security?[{[security]:[]}]:[],...(parameters?{parameters}:{}),...(body?{requestBody:{required:true,content:{'application/json':{schema:ref(body)}}}}:{}),responses};
};
const pathId={name:'id',in:'path',required:true,schema:string};
const idem={name:'Idempotency-Key',in:'header',required:true,schema:{type:'string',minLength:1,maxLength:128},description:'Reuse only for the same normalized action.'};
const q=(name,schema)=>({name,in:'query',required:false,schema});
const inputErrors=[400,401,413,503,500];
const htmlOp=id=>op(id,'html',{security:null,errors:[]});
export function openapi(){
 return {
  openapi:'3.1.0',info:{title:'Spark Sprint synthetic QA inquiry API',version:'4.4.0',description:'Standalone QA integration only. No live intake, outbound communication or production ERP replacement. AdminBearer and VapiSecret must be separate configured credentials; actors identify authenticated scope, not an individual staff identity.'},servers:[{url:'/'}],
  paths:{
   '/':{get:htmlOp('getQaHome')},
   '/inquiries':{get:htmlOp('getQaInquiries')},
   '/health':{get:op('getQaHealth','Health',{security:null,errors:[]})},
   '/vapi':{post:op('receiveSyntheticVapiTools','VapiResult',{security:'VapiSecret',body:'VapiInput',errors:inputErrors,description:'Tool results report REJECTED or SAVED_QA independently. Only configured synthetic assistant IDs, approved fixtures and consent are accepted.'})},
   '/api/schema':{get:op('getInquirySchema','FieldSchema')},
   '/api/openapi':{get:op('getOpenApi','OpenAPIDocument')},
   '/api/inquiries':{
    get:op('listInquiries','InquiryList',{errors:[400,401,503,500],parameters:[q('offset',{type:'integer',minimum:0,maximum:100000}),...['inquiryType','customerType','department','status','callerCity','offerInterest'].map(k=>q(k,en(k==='department'?dept:k==='status'?statuses:fields[k].choices)))]}),
    post:op('createSyntheticInquiry','InquiryResult',{code:201,body:'InquiryInput',parameters:[idem],errors:[...inputErrors,409],description:'Canonical same-payload retries return the original reference (201); changed normalized payload is 409. No live action.'})
   },
   '/api/inquiries/{id}':{
    get:op('getInquiry','InquiryDetail',{parameters:[pathId],errors:[401,404,503,500]}),
    patch:op('updateInquiryStatus','StatusResult',{parameters:[pathId],body:'StatusInput',errors:[...inputErrors,404,409],description:'Send expectedRevision from detail GET; stale mutation returns 409 and must be reviewed again. Any declared status may be set by QA admin. No-op reports updated:0, unknown ID returns 404. Changed status emits atomic audit event.'})
   },
   '/api/inquiries/{id}/followups':{
    get:op('getFollowupHistory','FollowupHistory',{parameters:[pathId],errors:[401,404,503,500]}),
    post:op('recordFollowup','FollowupResult',{code:201,parameters:[pathId,idem],body:'FollowupInput',errors:[...inputErrors,404,409],description:'New outcomes require expectedRevision from detail GET, open consented confirmed callback inquiry, and atomic revision match. A stale action returns 409. Same inquiry/key/outcome receipt replay returns the original outcome even after later changes; no additional write. Different replay outcome is 400. No call or email is sent.'})
   },
   '/api/notification-settings':{
    get:op('getNotificationSettings','Notification'),
    put:op('saveNotificationSettings','Notification',{body:'NotificationInput',errors:[...inputErrors,409],description:'Destination and preference fields plus expectedRevision from GET. Atomic stale preference request returns 409; reload and explicitly review. Initial revision is 0. Identical current values preserve audit and updatedAt. DeliveryEnabled remains false.'})
   },
   '/api/dashboard':{get:op('getDashboard','Dashboard')},
   '/api/reports':{get:op('getReports','Report')},
   '/api/audit':{get:op('listAudit','AuditList',{errors:[400,401,503,500],parameters:[q('entityType',en(['inquiry','notification_settings'])),q('entityId',{type:'string',maxLength:128}),q('before',{type:'integer',minimum:1}),q('limit',{type:'integer',minimum:1,maximum:100})],description:'Append-only lifecycle events, latest first; before is exclusive cursor. Entity ID requires an entity type. Legacy rows are baseline snapshots rather than fabricated events; audit omits records, destination settings values, raw request IDs and secrets.'})}
  },
  components:{securitySchemes:{AdminBearer:{type:'http',scheme:'bearer'},VapiSecret:{type:'apiKey',in:'header',name:'X-Vapi-Secret'}},schemas}
 };
}
