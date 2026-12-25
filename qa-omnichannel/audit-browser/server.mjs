// Loopback-only QA adapter exercising the actual Worker, migrations and SQLite.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from '../../src/worker.mjs';
const sqlite=new DatabaseSync(':memory:');
const dir=new URL('../../migrations/',import.meta.url);
for(const file of readdirSync(dir).filter(x=>x.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL(file,dir),'utf8'));
const DB={prepare(sql){const st=sqlite.prepare(sql);const wrap=(args=[])=>({bind:(...v)=>wrap(v),run:async()=>({meta:{changes:st.run(...args).changes}}),first:async()=>st.get(...args),all:async()=>({results:st.all(...args)})});return wrap()}};
const env={DB,ADMIN_SECRET:'a'.repeat(40),VAPI_SECRET:'b'.repeat(40)};
const server=createServer(async(req,res)=>{
 try{
  const chunks=[];for await(const chunk of req)chunks.push(chunk);
  const body=Buffer.concat(chunks);
  const response=await worker.fetch(new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,...(req.method==='GET'||req.method==='HEAD'?{}:{body})}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('QA fixture adapter failed');}
});
server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
