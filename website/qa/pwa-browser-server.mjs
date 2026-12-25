import http from 'node:http';
globalThis.fetch=async()=>new Response('Fixture origin blocked',{status:404,headers:{'x-robots-tag':'noindex'}});
const {default:worker}=await import('../dist/worker.mjs');
const server=http.createServer(async(req,res)=>{
 try{let chunks=[];for await(const x of req)chunks.push(x);const headers=new Headers();
 for(const [k,v] of Object.entries(req.headers))if(typeof v==='string'&&!['host','connection','content-length','accept-encoding'].includes(k))headers.set(k,v);
 const init={method:req.method,headers};if(!['GET','HEAD'].includes(req.method))init.body=Buffer.concat(chunks);
 const r=await worker.fetch(new Request('https://sparksprint.ca'+req.url,init),{},{});res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(500);res.end('fixture error')}
});server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
