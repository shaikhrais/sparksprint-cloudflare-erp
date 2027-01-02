// Lossless representation of reviewed inline HTML assets. Only the JSON
// literal after a single known marker is transformed; never rewrite code.
export function deduplicateWebsiteAssets(source){
 const marker='const WEBSITE_ASSETS=';
 if(source.split(marker).length!==2)throw Error('asset marker mismatch');
 const start=source.indexOf(marker)+marker.length;
 let depth=0,inside=false,escaped=false,end=-1;
 if(source[start]!=='{')throw Error('asset JSON start mismatch');
 for(let i=start;i<source.length;i++){
  const c=source[i];
  if(inside){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c==='"')inside=false;continue}
  if(c==='"')inside=true;else if(c==='{')depth++;else if(c==='}'&&--depth===0){end=i+1;break}
 }
 if(end<0)throw Error('asset JSON incomplete');
 const assets=JSON.parse(source.slice(start,end));
 const entries=Object.entries(assets);
 if(entries.length!==38||entries.some(([p,v])=>!p.startsWith('/')||!Array.isArray(v)||v.length!==2||v.some(s=>typeof s!=='string')))throw Error('asset shape mismatch');
 const counts=new Map;
 for(const [, [body,mime]] of entries){
  if(!mime.startsWith('text/html'))continue;
  for(const rx of [/<header\b[^>]*>[\s\S]*?<\/header>/gi,/<footer\b[^>]*>[\s\S]*?<\/footer>/gi,/<aside\b[^>]*>[\s\S]*?<\/aside>/gi,/<nav\b[^>]*>[\s\S]*?<\/nav>/gi,/<link\b[^>]*>/gi,/<meta\b[^>]*>/gi,/<img\b[^>]*>/gi,/<script\b[^>]*>[\s\S]*?<\/script>/gi,/<svg\b[^>]*>[\s\S]*?<\/svg>/gi,/<li\b[^>]*>[\s\S]*?<\/li>/gi,/<a\b[^>]*>[\s\S]*?<\/a>/gi,/<p\b[^>]*>[\s\S]*?<\/p>/gi,/<section\b[^>]*>[\s\S]*?<\/section>/gi,/<div\b[^>]*>[\s\S]*?<\/div>/gi]){
   for(const m of body.matchAll(rx)){const x=m[0];if(x.length>=45)counts.set(x,(counts.get(x)||0)+1)}
  }
 }
 let common=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[0].length-a[0].length||(a[0]<b[0]?-1:1)).map(([x])=>x);
 let usage;
 function segment(body){
  const parts=[];let i=0;
  while(i<body.length){
   let at=body.length,index=-1;
   for(let k=0;k<common.length;k++){const found=body.indexOf(common[k],i);if(found!==-1&&(found<at||found===at&&index===-1)){at=found;index=k}}
   if(at>i)parts.push(body.slice(i,at));
   if(index<0)break;
   parts.push(index);usage[index]=(usage[index]||0)+1;i=at+common[index].length;
  }
  if(parts.map(x=>typeof x==='number'?common[x]:x).join('')!==body)throw Error('asset reconstruction mismatch');
  return parts;
 }
 for(let i=0;i<8;i++){usage=[];for(const [, [body]] of entries)segment(body);const previous=common.length;common=common.filter((_,i)=>(usage[i]||0)>1);if(previous===common.length)break}
 const quote=JSON.stringify;usage=[];
 const expression='(()=>{const d='+quote(common)+';return {'+entries.map(([p,[body,mime]])=>quote(p)+':['+(segment(body).map(x=>typeof x==='number'?'d['+x+']':quote(x)).join('+')||'""')+','+quote(mime)+']').join(',')+'};})()';
 return {source:source.slice(0,start)+expression+source.slice(end),assetCount:entries.length,dictionaryCount:common.length};
}
