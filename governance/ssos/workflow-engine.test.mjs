import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateWorkflow,startWorkflow,completeTask} from './workflow-engine.mjs';
for(const file of ['ai-workflows.json','business-workflows.json']){
 const {workflows}=JSON.parse(readFileSync(new URL(file,import.meta.url)));
 test(file+' graphs',()=>{for(const w of workflows)assert.equal(validateWorkflow(w),true)});
}
const w={id:'WF-QA',version:'1',status:'approved',tasks:[{id:'a',role:'executor',evidence:'result',dependsOn:[]},{id:'b',role:'independent-reviewer',evidence:'review',dependsOn:['a']}]};
const start=()=>startWorkflow(w,{allowed:true,resource:w.id},'run');
const args=(id,actor,rev)=>({taskId:id,actor,evidence:{id:'proof-'+id,verified:true},expectedRevision:rev,decision:{allowed:true,resource:'run:'+id}});
test('draft blocked',()=>assert.throws(()=>startWorkflow({...w,status:'draft'},{allowed:true,resource:w.id},'run')));
test('dependency blocked',()=>assert.throws(()=>completeTask(w,start(),args('b',{id:'reviewer',role:'independent-reviewer'},0))));
test('missing evidence blocked',()=>assert.throws(()=>completeTask(w,start(),{...args('a',{id:'worker',role:'executor'},0),evidence:null})));
test('complete with independent review',()=>{const r=completeTask(w,start(),args('a',{id:'worker',role:'executor'},0));assert.throws(()=>completeTask(w,r,args('b',{id:'worker',role:'independent-reviewer'},1)));assert.throws(()=>completeTask(w,r,args('b',{id:'reviewer',role:'independent-reviewer'},0)));assert.equal(completeTask(w,r,args('b',{id:'reviewer',role:'independent-reviewer'},1)).status,'complete')});
