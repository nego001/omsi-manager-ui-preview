import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {projectMemoryScope,identifyMemorySource,openProjectMemory,PROJECT_MEMORY_KEY} from '../../src/local-project-memory.mjs';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function wav(v=1000){const p=new Uint8Array(192000);new DataView(p.buffer).setInt16(0,v,true);return pcmToCaptureWav(p,1);}
async function decision(bytes){const s=createAudioEngineeringSession(bytes),p=await s.prepare('low-cut');return (await s.approveReviewed(p.id)).decision;}
test('AI07.05A explicit save persists bounded decision metadata and reloads without audio',async()=>{
 const bytes=wav(),scope=projectMemoryScope('Ônibus 1721',await identifyMemorySource(bytes)),s=storage(),d=await decision(bytes),m=openProjectMemory(s,scope);
 assert.deepEqual(m.read(),[]);assert.equal(s.getItem(PROJECT_MEMORY_KEY),null);assert.throws(()=>m.save(d),/REFUSED/);
 assert.equal(m.save(d,{approved:true}).length,1);assert.equal(m.save(d,{approved:true}).length,1);
 const r=openProjectMemory(s,scope).read()[0];assert.equal(r.outputSha256,d.selected.outputSha256);assert.equal(r.physicalListeningVerified,false);assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.settings));assert.ok(!s.getItem(PROJECT_MEMORY_KEY).includes('"bytes"'));
});
test('AI07.05A distinct named scopes and exact WAV identities never share decisions',async()=>{
 const a=wav(),b=wav(2000),s=storage(),ha=await identifyMemorySource(a),hb=await identifyMemorySource(b),d=await decision(a);
 const x=openProjectMemory(s,projectMemoryScope('Projeto A',ha)),y=openProjectMemory(s,projectMemoryScope('Projeto B',ha)),z=openProjectMemory(s,projectMemoryScope('Projeto A',hb));
 x.save(d,{approved:true});assert.equal(y.read().length,0);assert.equal(z.read().length,0);assert.throws(()=>z.save(d,{approved:true}),/REFUSED/);y.save(d,{approved:true});assert.throws(()=>x.clear(),/REFUSED/);x.clear({approved:true});assert.equal(x.read().length,0);assert.equal(y.read().length,1);y.remove(d.selected.id,{approved:true});assert.equal(s.getItem(PROJECT_MEMORY_KEY),null);
});
test('AI07.05A malformed storage refuses reads and mutations without silently replacing data',async()=>{
 const bytes=wav(),d=await decision(bytes),s=storage(),m=openProjectMemory(s,projectMemoryScope('A',await identifyMemorySource(bytes)));
 for(const raw of ['{broken','{"schemaVersion":2,"projects":[]}','x'.repeat(262145)]){s.setItem(PROJECT_MEMORY_KEY,raw);assert.throws(()=>m.read(),/REFUSED/);assert.throws(()=>m.save(d,{approved:true}),/REFUSED/);assert.equal(s.getItem(PROJECT_MEMORY_KEY),raw);}
 assert.throws(()=>projectMemoryScope('../A',d.selected.inputSha256),/REFUSED/);
});
test('AI07.05A capacity refuses instead of evicting project decisions and deletion frees space',async()=>{
 const bytes=wav(),h=await identifyMemorySource(bytes),s=storage(),d=await decision(bytes);
 for(let i=0;i<12;i++)openProjectMemory(s,projectMemoryScope('P'+i,h)).save(d,{approved:true});
 const next=openProjectMemory(s,projectMemoryScope('P12',h));assert.throws(()=>next.save(d,{approved:true}),/REFUSED/);openProjectMemory(s,projectMemoryScope('P0',h)).clear({approved:true});assert.equal(next.save(d,{approved:true}).length,1);
});
