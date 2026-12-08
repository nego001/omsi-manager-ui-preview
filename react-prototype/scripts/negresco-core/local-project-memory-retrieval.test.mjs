import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {projectMemoryScope,identifyMemorySource,openProjectMemory,parseProjectMemoryBackup,PROJECT_MEMORY_KEY} from '../../src/local-project-memory.mjs';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function wav(){const p=new Uint8Array(192000);new DataView(p.buffer).setInt16(0,20000,true);return pcmToCaptureWav(p,1);}
async function fixture(){const bytes=wav(),scope=projectMemoryScope('Motor A',await identifyMemorySource(bytes)),s=createAudioEngineeringSession(bytes),store=storage(),memory=openProjectMemory(store,scope);return {bytes,scope,s,store,memory};}
async function save(f,goal,parameters){const p=await f.s.prepare(goal,{parameters}),{decision}=await f.s.approveReviewed(p.id);f.memory.save(decision,{approved:true});return p;}
test('AI07.05B retrieval filters exact goals in reverse insertion order and recalls only settings',async()=>{
 const f=await fixture(),a=await save(f,'low-cut',{hz:80,q:1}),b=await save(f,'parametric-eq',{hz:1000,q:1,db:-4}),c=await save(f,'low-cut',{hz:160,q:1});
 assert.deepEqual(f.memory.retrieve().map(r=>r.id),[c.id,b.id,a.id]);const rows=f.memory.retrieve('low-cut');assert.deepEqual(rows.map(r=>r.id),[c.id,a.id]);assert.equal(rows[0].settings.hz,160);assert.ok(Object.isFrozen(rows));assert.throws(()=>f.memory.retrieve('unknown'),/REFUSED/);
 const p=await f.s.prepare(rows[0].goal,{parameters:rows[0].settings});assert.equal(p.outputSha256,c.outputSha256);assert.notEqual(p.id,c.id);
});
test('AI07.05B scoped backup round trip and idempotent merge require explicit approval',async()=>{
 const f=await fixture(),a=await save(f,'low-cut');const raw=f.memory.backup(),dest=storage(),m=openProjectMemory(dest,f.scope);
 assert.equal(parseProjectMemoryBackup(raw,f.scope)[0].id,a.id);assert.throws(()=>m.mergeBackup(raw),/REFUSED/);assert.equal(dest.getItem(PROJECT_MEMORY_KEY),null);
 assert.equal(m.mergeBackup(raw,{approved:true}).length,1);assert.equal(m.mergeBackup(raw,{approved:true}).length,1);assert.equal(m.read()[0].physicalListeningVerified,false);
 const b=await save(f,'peak-headroom');assert.deepEqual(m.mergeBackup(f.memory.backup(),{approved:true}).map(r=>r.id),[a.id,b.id]);
});
test('AI07.05B backup rejects foreign scope, extra fields, altered IDs and conflicts without writing',async()=>{
 const f=await fixture();await save(f,'low-cut');const raw=f.memory.backup(),before=f.store.getItem(PROJECT_MEMORY_KEY),other=openProjectMemory(f.store,projectMemoryScope('Motor B',f.scope.inputSha256));assert.throws(()=>other.mergeBackup(raw,{approved:true}),/REFUSED/);
 const parsed=JSON.parse(raw);for(const altered of [{...parsed,execute:true},{...parsed,records:[{...parsed.records[0],outputSha256:'a'.repeat(64)}]},{...parsed,records:[{...parsed.records[0],physicalListeningVerified:true}]},{...parsed,records:[parsed.records[0],parsed.records[0]]}]){assert.throws(()=>f.memory.mergeBackup(JSON.stringify(altered),{approved:true}),/REFUSED/);assert.equal(f.store.getItem(PROJECT_MEMORY_KEY),before);}
 assert.throws(()=>f.memory.mergeBackup('x'.repeat(262145),{approved:true}),/REFUSED/);
});
test('AI07.05B merge enforces capacity without partial writes or silent eviction',async()=>{
 const f=await fixture();const p=await save(f,'peak-headroom'),raw=JSON.parse(f.memory.backup());
 const record=raw.records[0];raw.records=Array.from({length:16},(_,i)=>({...record,id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0')}));
 const before=f.store.getItem(PROJECT_MEMORY_KEY);assert.throws(()=>f.memory.mergeBackup(JSON.stringify(raw),{approved:true}),/REFUSED/);assert.equal(f.store.getItem(PROJECT_MEMORY_KEY),before);assert.equal(f.memory.read()[0].id,p.id);
});
