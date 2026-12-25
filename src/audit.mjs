import {RequestError} from './errors.mjs';
const allowed=new Set(['entityType','entityId','before','limit']);
const safeInteger=(s,name,min,max)=>{
 if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s))||Number(s)<min||Number(s)>max)throw new RequestError('Invalid '+name);
 return Number(s);
};
export async function readAudit(db,url){
 const query=url.searchParams;
 for(const k of query.keys())if(!allowed.has(k)||query.getAll(k).length!==1)throw new RequestError('Invalid audit filter');
 const type=query.get('entityType'),id=query.get('entityId'),before=query.get('before'),limit=query.has('limit')?safeInteger(query.get('limit'),'limit',1,100):50;
 if(type!==null&&!['inquiry','notification_settings'].includes(type))throw new RequestError('Invalid entity type');
 if(id!==null&&(!type||!id||id.length>128))throw new RequestError('Entity ID requires an entity type');
 const where=[],args=[];
 if(type!==null){where.push('entity_type=?');args.push(type);}
 if(id!==null){where.push('entity_id=?');args.push(id);}
 if(before!==null){where.push('seq<?');args.push(safeInteger(before,'before',1,Number.MAX_SAFE_INTEGER));}
 const sql='SELECT seq,entity_type,entity_id,action,actor_scope,source,department,previous_status,status,outcome,related_id,recorded_at_utc FROM inquiry_audit'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY seq DESC LIMIT ?';
 const {results}=await db.prepare(sql).bind(...args,limit+1).all();
 const rows=results.slice(0,limit);
 return {rows,limit,nextBefore:results.length>limit?rows.at(-1).seq:null};
}
