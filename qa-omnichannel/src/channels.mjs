export const channels=['phone','sms','whatsapp','email','website','social','chat','other'];
export async function channelList(db){
 const {results}=await db.prepare('SELECT channel,COUNT(*) AS count FROM qa_channel_events WHERE test=1 GROUP BY channel').all();
 const {results:rows}=await db.prepare('SELECT id,channel,event_ref,received_at,summary,status FROM qa_channel_events WHERE test=1 ORDER BY received_at DESC,id DESC LIMIT 100').all();
 return {mode:'QA ONLY',channels:channels.map(channel=>({channel,fixtureCount:results.find(row=>row.channel===channel)?.count??0,providerStatus:channel==='phone'?'existing QA call records displayed separately':'unconnected'})),rows,liveIntake:false};
}
export async function addChannelFixture(db,b,ref){
 if(!b||Object.keys(b).some(x=>!['channel','consent'].includes(x))||!channels.includes(b.channel)||b.consent!==true||typeof ref!=='string'||!/^qa-[a-z0-9-]{1,80}$/i.test(ref))throw Error('Synthetic channel and explicit permission required');
 const id=crypto.randomUUID(),now=new Date().toISOString();
 // Fixed synthetic text only: no customer data, phone numbers, message content or attachments.
 await db.prepare('INSERT INTO qa_channel_events(id,channel,event_ref,received_at,summary) VALUES(?,?,?,?,?) ON CONFLICT(channel,event_ref) DO NOTHING').bind(id,b.channel,ref,now,'Synthetic '+b.channel+' inquiry').run();
 return db.prepare('SELECT id,channel,event_ref,received_at,summary,status FROM qa_channel_events WHERE channel=? AND event_ref=? AND test=1').bind(b.channel,ref).first();
}
