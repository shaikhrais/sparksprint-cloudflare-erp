import http from 'node:http';
globalThis.fetch=async request=>new Response('Fixture origin blocked',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:worker}=await import('../dist/worker.mjs');
const env={MICHAEL_CHAT_ENABLED:'true',MICHAEL_CHAT_RATE_LIMIT:{limit:async()=>{await new Promise(r=>setTimeout(r,350));return {success:true}}}};
const server=http.createServer(async(req,res)=>{
 try{let chunks=[];for await(const x of req)chunks.push(x);
 const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(typeof v==='string'&&!['host','connection','content-length','accept-encoding'].includes(k))headers.set(k,v);
 headers.set('CF-Connecting-IP','192.0.2.11');if(!['GET','HEAD'].includes(req.method))headers.set('Origin','https://sparksprint.ca');
 const options={method:req.method,headers};if(!['GET','HEAD'].includes(req.method))options.body=Buffer.concat(chunks);
 const r=await worker.fetch(new Request('https://sparksprint.ca'+req.url,options),env,{});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end('fixture error')}
});server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
