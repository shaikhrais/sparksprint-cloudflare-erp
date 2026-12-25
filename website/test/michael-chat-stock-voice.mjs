import assert from 'node:assert/strict';
import test from 'node:test';
import {sha256,voiceAssetPath,selectMichaelStockVoice,validateMichaelStockVoice,fetchMichaelVoice,createMichaelVoicePlayer,waitSloganReply,WAIT_SLOGAN} from '../src/michael-chat-stock-voice.mjs';
const audio=new Uint8Array([0,1,2,3,4]); // unplayable fixture bytes, never an actual voice
const make=async(audience='public',id=audience+'-intro',answer='Approved text.')=>{
 const reply={ok:true,mode:'knowledge',answer,sourceIds:[id]};
 const entry={answerSha256:await sha256(answer),audioSha256:await sha256(audio),bytes:audio.length};
 const manifest={version:1,provider:'pocket-tts',voice:'michael',audience,entries:{[id]:entry}};
 return {reply,manifest,entry};
};
const response=(data=audio,extra={})=>new Response(data,{headers:{'Content-Type':'audio/mpeg',...extra}});
test('default and fallback never claim stock voice',async()=>{
 const {reply,manifest}=await make();
 assert.equal(await selectMichaelStockVoice(reply,'public',undefined),null);
 assert.equal(await selectMichaelStockVoice({...reply,sourceIds:[]},'public',manifest),null);
 assert.equal(await selectMichaelStockVoice({...reply,sourceIds:['public-intro','public-other']},'public',manifest),null);
 const v=await selectMichaelStockVoice(reply,'public',manifest);
 assert.equal(v.voice,'michael');assert.equal(v.provider,'pocket-tts');
});
test('source scope, text mismatch, provider and URL are fail closed',async()=>{
 const {reply,manifest}=await make();
 assert.equal(await selectMichaelStockVoice({...reply,answer:'Different text.'},'public',manifest),null);
 assert.equal(await selectMichaelStockVoice(reply,'ssm',manifest),null);
 assert.equal(await selectMichaelStockVoice(reply,'public',{...manifest,voice:'device'}),null);
 const voice=await selectMichaelStockVoice(reply,'public',manifest);
 assert.ok(await validateMichaelStockVoice({...reply,voice},'public'));
 assert.equal(await validateMichaelStockVoice({...reply,voice:{...voice,path:'https://evil.invalid/a.mp3'}},'public'),null);
 assert.throws(()=>voiceAssetPath('public','ssm-internal','a'.repeat(64)));
});
test('SSM path is protected API and public manifest cannot resolve private source',async()=>{
 const {reply,manifest,entry}=await make('ssm');
 assert.equal(await selectMichaelStockVoice(reply,'public',manifest),null);
 const v=await selectMichaelStockVoice(reply,'ssm',manifest);
 assert.equal(v.path,'/api/michael/chat-audio/ssm-intro/'+entry.answerSha256+'.mp3');
 assert.equal(await validateMichaelStockVoice({...reply,voice:v},'public'),null);
});
test('standing wait slogan allowed only fixed text/source mode',async()=>{
 const r=waitSloganReply('public');
 assert.equal(r.answer,WAIT_SLOGAN);
 const {manifest}=await make('public','public-wait-slogan',WAIT_SLOGAN);
 assert.ok(await selectMichaelStockVoice(r,'public',manifest));
 assert.equal(await selectMichaelStockVoice({...r,answer:'Altered words'},'public',manifest),null);
 assert.equal(await selectMichaelStockVoice({...r,mode:'knowledge'},'public',manifest),null);
});
test('valid clip is fetched same-origin with redirect blocked and exact bytes verified',async()=>{
 const {reply,manifest}=await make('ssm');reply.voice=await selectMichaelStockVoice(reply,'ssm',manifest);
 let calls=0;
 const blob=await fetchMichaelVoice(reply,'ssm',{fetcher:async(path,opts)=>{
   calls++;assert.equal(path,reply.voice.path);assert.equal(opts.credentials,'same-origin');
   assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');return response();
 }});
 assert.equal(calls,1);assert.deepEqual(new Uint8Array(await blob.arrayBuffer()),audio);assert.equal(blob.type,'audio/mpeg');
});
test('mismatch, truncated, oversized and wrong MIME never played',async()=>{
 const {reply,manifest}=await make();reply.voice=await selectMichaelStockVoice(reply,'public',manifest);
 let fetches=0;
 assert.equal(await fetchMichaelVoice({...reply,answer:'Different'},'public',{fetcher:async()=>{fetches++;return response()}}),null);
 assert.equal(fetches,0);
 for(const fixture of [response(new Uint8Array([1,1,2,3,4])),response(audio.slice(0,2)),
     response(new Uint8Array(6)),response(audio,{'Content-Type':'text/plain'}),response(audio,{'Content-Length':'99'})]){
   await assert.rejects(fetchMichaelVoice(reply,'public',{fetcher:async()=>fixture}));
 }
});
test('waiting audio: answer arrival cancels in-flight fetch; stale bytes cannot start',async()=>{
 const r=waitSloganReply('public'),{manifest}=await make('public','public-wait-slogan',WAIT_SLOGAN);
 r.voice=await selectMichaelStockVoice(r,'public',manifest);
 let playCalls=0,requested,resolve;
 const fetchStarted=new Promise(x=>requested=x);
 const fetchWait=new Promise(x=>resolve=x);
 const audioEl={pause(){},removeAttribute(){},load(){},async play(){playCalls++}};
 const p=createMichaelVoicePlayer(audioEl,{fetcher:async(_url,opts)=>{requested(opts.signal);return fetchWait},urlApi:{createObjectURL(){throw Error('Must not create stale blob')},revokeObjectURL(){}}});
 const result=p.play(r,'public');const signal=await fetchStarted;
 p.stop();assert.equal(signal.aborted,true);resolve(response());
 assert.deepEqual(await result,{status:'cancelled'});assert.equal(playCalls,0);
});
test('native control fallback is distinct and active clip revoked on stop',async()=>{
 const {reply,manifest}=await make();reply.voice=await selectMichaelStockVoice(reply,'public',manifest);
 let revoked=0;const audioEl={pause(){},removeAttribute(){},load(){},async play(){throw Error('gesture')}};
 const p=createMichaelVoicePlayer(audioEl,{fetcher:async()=>response(),urlApi:{createObjectURL(){return 'blob:fixture'},revokeObjectURL(url){assert.equal(url,'blob:fixture');revoked++}}});
 assert.deepEqual(await p.play(reply,'public'),{status:'tap-audio-controls'});assert.equal(audioEl.controls,true);
 p.stop();assert.equal(revoked,1);
});
