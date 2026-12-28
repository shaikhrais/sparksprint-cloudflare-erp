// QA API boundary. Authentication, scoped authorization and durable audit are mandatory trusted adapters.
export function createApi({authenticate,authorize,store,audit,clock=Date.now,newId=()=>crypto.randomUUID()}={}){
 if(![authenticate,authorize,audit,clock,newId,store?.loadRun,store?.finish].every(x=>typeof x==='function'))throw Error('missing-trusted-adapter');
 const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 return async function handle(request){
  try{
   const url=new URL(request.url);
   const match=/^\/api\/ssos\/runs\/([A-Za-z0-9_-]{1,100})(?:\/tasks\/([A-Za-z0-9_-]{1,100})\/complete)?$/.exec(url.pathname);
   if(!match)return reply(404,{error:'not-found'});
   const [,runId,taskId]=match;
   const read=request.method==='GET'&&!taskId;
   const write=request.method==='POST'&&!!taskId;
   if(!read&&!write)return reply(405,{error:'method-not-allowed'});
   const actor=await authenticate(request);
   if(!actor?.id||!actor.role)return reply(401,{error:'unauthenticated'});
   const now=clock(), action=read?'read-run':'complete-task',resource=read?runId:runId+':'+taskId;
   const decision=await authorize({actor,action,resource,now});
   await audit({eventId:newId(),actorId:actor.id,action,resource,outcome:decision?.allowed===true?'allow':'deny',now});
   if(decision?.allowed!==true||decision.resource!==resource)return reply(403,{error:'forbidden'});
   if(read)return reply(200,store.loadRun(runId));
   if(!request.headers.get('content-type')?.startsWith('application/json'))return reply(415,{error:'unsupported-content-type'});
   const reader=request.body?.getReader();if(!reader)return reply(400,{error:'missing-body'});
   let size=0;const chunks=[];
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply(413,{error:'body-too-large'});}chunks.push(value);}
   const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
   let body;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{return reply(400,{error:'invalid-json'});}
   if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['evidenceId','expectedRevision'].includes(k))||typeof body.evidenceId!=='string'||!body.evidenceId.trim()||!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<0)return reply(400,{error:'invalid-input'});
   // Recheck permission synchronously inside the store transaction via a trusted adapter.
   const result=store.finish({runId,taskId,actor,evidenceId:body.evidenceId,expectedRevision:body.expectedRevision,eventId:newId(),now:clock(),authorize:ctx=>authorize(ctx)});
   return reply(200,result);
  }catch(e){
   if(['run-not-found'].includes(e.message))return reply(404,{error:'not-found'});
   if(['revision-conflict','stale-or-inactive','dependency-or-state'].includes(e.message))return reply(409,{error:'state-conflict'});
   if(['workflow-not-current','unverified-evidence','missing-authorization-or-evidence','self-review'].includes(e.message))return reply(403,{error:'transition-denied'});
   return reply(500,{error:'internal-error'});
  }
 };
}
