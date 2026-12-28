import test from 'node:test';
import assert from 'node:assert/strict';
import {authorize,executeGoverned} from './gateway.mjs';
import {readFileSync} from 'node:fs';
const protocols=JSON.parse(readFileSync(new URL('./protocols.json',import.meta.url)));
const registry=JSON.parse(readFileSync(new URL('./registry.json',import.meta.url)));
const now=Date.parse('2026-12-28');
const approved={status:'approved',version:'1',approvedBy:'reviewer',ownerId:'owner',reviewDue:'2027-01-01'};
const fixture=()=>({action:'generate-code',actor:{id:'agent'},resource:'repo:qa',now,
 policies:[{...approved,id:'AI-005',action:'generate-code',standard:'SSOS-05'}],
 standards:[{...approved,id:'SSOS-05'}],
 grants:[{actorId:'agent',action:'generate-code',resource:'repo:qa',protocolVersion:'1',standardVersion:'1',expiresAt:'2027-01-01'}]});
test('all sixteen draft protocols deny',()=>{assert.equal(protocols.length,16);assert.equal(registry.standards.length,17);for(const p of protocols)assert.equal(authorize({...fixture(),action:p.action,policies:protocols,standards:registry.standards}).allowed,false)});
test('approved scoped fixture allows',()=>assert.equal(authorize(fixture()).allowed,true));
for(const [name,mutate] of [
 ['unknown action',x=>x.action='unknown'],['missing policy',x=>x.policies=[]],
 ['duplicate policy',x=>x.policies.push(x.policies[0])],['expired policy',x=>x.policies[0].reviewDue='2020-01-01'],
 ['self approval',x=>x.policies[0].approvedBy='agent'],['missing standard',x=>x.standards=[]],
 ['draft standard',x=>x.standards[0].status='draft'],['wrong scope',x=>x.resource='repo:production'],
 ['expired grant',x=>x.grants[0].expiresAt='2020-01-01'],['stale version',x=>x.grants[0].protocolVersion='0']
])test(name,()=>{const x=fixture();mutate(x);assert.equal(authorize(x).allowed,false)});
test('audit failure prevents execution',async()=>{let called=false;await assert.rejects(executeGoverned(fixture(),{audit:async()=>{throw Error('offline')},execute:async()=>{called=true}}));assert.equal(called,false)});
test('denial is audited without execution',async()=>{let called=false;const x=fixture();x.grants=[];const events=[];await executeGoverned(x,{audit:async e=>events.push(e),execute:async()=>{called=true}});assert.equal(called,false);assert.equal(events.length,1)});
