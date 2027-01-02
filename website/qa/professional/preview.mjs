// Loopback-only preview server. All origin fallbacks return 404; no real
// calls, enquiries, analytics or provider requests are permitted.
import {createServer} from 'node:http';
globalThis.fetch=async()=>new Response('Offline synthetic origin',{status:404,headers:{'X-Robots-Tag':'noindex'}});
const {default:worker}=await import('../../dist/worker-professional.mjs');
const env={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>({success:true})}};
const server=createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
  const response=await worker.fetch(new Request('https://sparksprint.ca'+req.url,{method:req.method}),env,{});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Synthetic preview failure')}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
