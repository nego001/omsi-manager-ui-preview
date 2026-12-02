import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {projectMemoryScope,identifyMemorySource,openProjectMemory,summarizeProjectMemory} from '../../src/local-project-memory.mjs';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
async function fixture(){
 const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(25000*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}
 const bytes=pcmToCaptureWav(p,1),scope=projectMemoryScope('Motor A',await identifyMemorySource(bytes)),s=createAudioEngineeringSession(bytes),memory=openProjectMemory(storage(),scope);
 return {scope,s,memory};
}
async function save(f,goal,parameters,reason='manual-choice'){const p=await f.s.prepare(goal,{parameters}),{decision}=await f.s.approveReviewed(p.id,{reason});f.memory.save(decision,{approved:true});return p;}
test('AI07.05C repeated settings count decisions separately from identical PCM outputs',async()=>{
 const f=await fixture(),a=await save(f,'low-cut',{hz:80,q:1}),b=await save(f,'low-cut',{hz:80,q:1},'listening-preference');
 assert.notEqual(a.id,b.id);assert.equal(a.outputSha256,b.outputSha256);
 const summary=summarizeProjectMemory(f.memory.read(),f.scope),g=summary.goals.find(x=>x.goal==='low-cut');
 assert.equal(summary.recordCount,2);assert.equal(summary.distinctOutputCount,1);assert.equal(g.status,'repeated');assert.equal(g.groups[0].recordCount,2);assert.equal(g.groups[0].distinctOutputs,1);assert.equal(g.groups[0].declaredListeningCount,1);assert.equal(g.reasons['listening-preference'],1);
 for(const k of ['independentEvidenceVerified','physicalListeningVerified','automaticRecommendation','automaticAction'])assert.equal(summary[k],false);
 assert.ok(Object.isFrozen(summary)&&Object.isFrozen(g.groups[0].recordIds));
});
test('AI07.05C divergent settings remain descriptive and deletion immediately recomputes profile',async()=>{
 const f=await fixture(),a=await save(f,'low-cut',{hz:80,q:1}),b=await save(f,'low-cut',{hz:160,q:1});await save(f,'peak-headroom',{targetDb:-6});
 let summary=summarizeProjectMemory(f.memory.read(),f.scope),g=summary.goals.find(x=>x.goal==='low-cut');
 assert.equal(g.status,'divergent');assert.equal(g.distinctSettings,2);assert.equal(g.inconsistentRecords,false);assert.equal(g.distinctOutputs,2);
 f.memory.remove(b.id,{approved:true});g=summarizeProjectMemory(f.memory.read(),f.scope).goals.find(x=>x.goal==='low-cut');assert.equal(g.status,'single');assert.equal(g.groups[0].recordIds[0],a.id);
 f.memory.clear({approved:true});summary=summarizeProjectMemory(f.memory.read(),f.scope);assert.equal(summary.recordCount,0);assert.ok(summary.goals.every(x=>x.status==='empty'));
});
test('AI07.05C conflicting valid-looking imported measurements require review not majority vote',async()=>{
 const f=await fixture();await save(f,'low-cut',{hz:80,q:1});const backup=JSON.parse(f.memory.backup()),r=backup.records[0];
 backup.records=[{...r,id:'00000000-0000-4000-8000-000000000001',outputSha256:'a'.repeat(64)},{...r,id:'00000000-0000-4000-8000-000000000002',afterRms:0}];
 f.memory.mergeBackup(JSON.stringify(backup),{approved:true});const g=summarizeProjectMemory(f.memory.read(),f.scope).goals.find(x=>x.goal==='low-cut');
 assert.equal(g.status,'review-required');assert.equal(g.inconsistentRecords,true);assert.equal(g.recordCount,3);
});
test('AI07.05C no cross-source aggregation and no stored data mutation',async()=>{
 const f=await fixture();await save(f,'peak-headroom');const before=f.memory.backup(),rows=f.memory.read();
 assert.throws(()=>summarizeProjectMemory(rows,projectMemoryScope('A','a'.repeat(64))),/REFUSED/);
 assert.throws(()=>summarizeProjectMemory([rows[0],rows[0]],f.scope),/REFUSED/);
 summarizeProjectMemory(rows,f.scope);assert.equal(f.memory.backup(),before);
});
