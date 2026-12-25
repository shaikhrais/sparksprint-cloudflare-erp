// A stock Michael voice clip is exact-match and optional; this module never calls TTS.
// Use separately scoped, approved static manifests. No audio is available by default.
const HEX=/^[a-f0-9]{64}$/;
const ID=/^(public|ssm)-[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_BYTES=3*1024*1024;
const MAX_TEXT=1200;
export const WAIT_SLOGAN='Spark Sprint. Business Growth & Automation Solutions. Build smarter, grow stronger.';
export function waitSloganReply(audience){if(!['public','ssm'].includes(audience))throw Error('Invalid audience');return {ok:true,mode:'wait_slogan',answer:WAIT_SLOGAN,sourceIds:[audience+'-wait-slogan']}}
const own=(o,key)=>Object.prototype.hasOwnProperty.call(o,key);
const scopeMatches=(audience,id)=>['public','ssm'].includes(audience)&&typeof id==='string'&&ID.test(id)&&id.startsWith(audience+'-');
export function voiceAssetPath(audience,sourceId,answerSha256){
 if(!scopeMatches(audience,sourceId)||typeof answerSha256!=='string'||!HEX.test(answerSha256))throw Error('Invalid voice source scope');
 return audience==='public'?'/assets/michael-chat-voice/'+sourceId+'-'+answerSha256+'.mp3':
 '/api/michael/chat-audio/'+sourceId+'/'+answerSha256+'.mp3';
}
export async function sha256(value){
 const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function isReply(reply,audience){
 return reply?.ok===true&&((reply.mode==='knowledge'&&reply.sourceIds?.[0]!==audience+'-wait-slogan')||(reply.mode==='wait_slogan'&&reply.answer===WAIT_SLOGAN&&reply.sourceIds?.[0]===audience+'-wait-slogan'))&&typeof reply.answer==='string'&&reply.answer.length>0&&reply.answer.length<=MAX_TEXT&&Array.isArray(reply.sourceIds)&&reply.sourceIds.length===1&&scopeMatches(audience,reply.sourceIds[0]);
}
function validEntry(e){
 return e!=null&&typeof e==='object'&&typeof e.answerSha256==='string'&&HEX.test(e.answerSha256)&&typeof e.audioSha256==='string'&&HEX.test(e.audioSha256)&&Number.isInteger(e.bytes)&&e.bytes>0&&e.bytes<=MAX_BYTES;
}
/** Server response decorator: exact source+answer hash and manifest scope must match.
 * Never pass the SSM manifest to untrusted/browser public endpoints. No audio by default.
 * The SSM audio HTTP handler MUST enforce the existing signed session + source role on every GET.
 */
export async function selectMichaelStockVoice(reply,audience,manifest){
 if(!isReply(reply,audience)||manifest?.version!==1||manifest.provider!=='pocket-tts'||manifest.voice!=='michael'||manifest.audience!==audience||
    manifest.entries==null||typeof manifest.entries!=='object'||!own(manifest.entries,reply.sourceIds[0]))return null;
 const sourceId=reply.sourceIds[0],e=manifest.entries[sourceId];
 if(!validEntry(e)||await sha256(reply.answer)!==e.answerSha256)return null;
 return {provider:'pocket-tts',voice:'michael',audience,sourceId,answerSha256:e.answerSha256,audioSha256:e.audioSha256,bytes:e.bytes,
  path:voiceAssetPath(audience,sourceId,e.answerSha256)};
}
/** Browser verifies source ID, scope, exact answer and constructed path. */
export async function validateMichaelStockVoice(reply,audience){
 const v=reply?.voice;
 if(!isReply(reply,audience)||!validEntry(v)||v.provider!=='pocket-tts'||v.voice!=='michael'||v.audience!==audience||v.sourceId!==reply.sourceIds[0])return null;
 if(v.path!==voiceAssetPath(audience,v.sourceId,v.answerSha256)||await sha256(reply.answer)!==v.answerSha256)return null;
 return v;
}
/** Explicit Play click only. Reject redirects, giant blobs, wrong MIME and stale/tampered bytes. */
export async function fetchMichaelVoice(reply,audience,{fetcher=fetch,signal}={}){
 const v=await validateMichaelStockVoice(reply,audience);if(!v)return null;
 const r=await fetcher(v.path,{method:'GET',credentials:'same-origin',redirect:'error',cache:audience==='ssm'?'no-store':'default',signal});
 if(!r.ok||r.redirected||String(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='audio/mpeg')throw Error('Michael voice unavailable');
 const declared=r.headers.get('Content-Length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)!==v.bytes))throw Error('Unexpected voice size');
 const reader=r.body?.getReader();if(!reader)throw Error('Voice body unavailable');
 const parts=[];let total=0;
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   if(!(value instanceof Uint8Array))throw Error('Invalid voice bytes');
   total+=value.byteLength;if(total>v.bytes||total>MAX_BYTES)throw Error('Voice exceeds size');
   parts.push(value);
  }
 }finally{try{await reader.cancel()}catch{}reader.releaseLock()}
 if(total!==v.bytes)throw Error('Incomplete voice response');
 const bytes=new Uint8Array(total);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
 if(await sha256(bytes)!==v.audioSha256)throw Error('Voice checksum mismatch');
 return new Blob([bytes],{type:'audio/mpeg'});
}
/** Browser playback controller: one clip at a time, abort and revoke on clear/close.
 * The caller must call play() on a user action. Caller may expose a separate
 * clearly labeled device-reader fallback; never label device speech as Michael.
 */
export function createMichaelVoicePlayer(audioElement,{fetcher=fetch,urlApi=URL}={}){
 let generation=0,controller=null,objectURL=null;
 function stop(){
  generation++;controller?.abort();controller=null;
  audioElement.pause();audioElement.removeAttribute('src');audioElement.load();
  if(objectURL){urlApi.revokeObjectURL(objectURL);objectURL=null}
 }
 async function play(reply,audience){
  stop();const my=generation;controller=new AbortController();
  try{
   const blob=await fetchMichaelVoice(reply,audience,{fetcher,signal:controller.signal});
   if(my!==generation)return {status:'cancelled'};
   if(!blob)return {status:'unavailable'};
   objectURL=urlApi.createObjectURL(blob);audioElement.src=objectURL;
   try{await audioElement.play();return my===generation?{status:'playing'}:{status:'cancelled'}}
   catch{
    if(my!==generation)return {status:'cancelled'};
    // Mobile browsers may need a second direct user gesture on native controls.
    audioElement.controls=true;return {status:'tap-audio-controls'}
   }
  }catch{if(my!==generation)return {status:'cancelled'};stop();return {status:'unavailable'}}
 }
 return {play,stop};
}
