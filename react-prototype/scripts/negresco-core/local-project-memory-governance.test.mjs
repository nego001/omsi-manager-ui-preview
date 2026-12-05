import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {projectMemoryScope,identifyMemorySource,openProjectMemory,createProjectMemoryReview,PROJECT_MEMORY_KEY} from '../../src/local-project-memory.mjs';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
async function fixture(){
 const p=new Uint8Array(192000);new DataView(p.buffer).setInt16(0,20000,true);const bytes=pcmToCaptureWav(p,1),hash=await identifyMemorySource(bytes),session=createAudioEngineeringSession(bytes),store=storage();
 const a=projectMemoryScope('Motor A',hash),b=projectMemoryScope('Motor B',hash);
 const plan=await session.prepare('low-cut'),{decision}=await session.approveReviewed(plan.id);
 openProjectMemory(store,a).save(decision,{approved:true});openProjectMemory(store,b).save(decision,{approved:true});
 return {store,a,b,decision,session};
}
test('AI07.05D inventory works without WAV and keeps exact scopes and untrusted profile',async()=>{
 const {store,a,b}=await fixture(),r=createProjectMemoryReview(store);
 assert.equal(r.scopes.length,2);assert.equal(r.recordCount,2);assert.deepEqual(r.scopes.map(x=>x.scope),[a,b]);assert.ok(r.storedBytes>0);assert.equal(r.origin,'untrusted-local-history');assert.ok(Object.isFrozen(r.scopes));assert.equal(r.scopes[0].profile.physicalListeningVerified,false);
});
test('AI07.05D record and scope deletion require approval and preserve unrelated scopes',async()=>{
 const {store,a,b,decision}=await fixture();let r=createProjectMemoryReview(store);assert.throws(()=>r.remove(a,decision.selected.id),/REFUSED/);assert.throws(()=>r.clearScope(a),/REFUSED/);r.remove(a,decision.selected.id,{approved:true});
 assert.equal(openProjectMemory(store,a).read().length,0);assert.equal(openProjectMemory(store,b).read().length,1);assert.throws(()=>r.clearScope(b,{approved:true}),/STALE/);
 r=createProjectMemoryReview(store);r.clearScope(b,{approved:true});assert.equal(store.getItem(PROJECT_MEMORY_KEY),null);
});
test('AI07.05D stale inventory cannot erase a newly saved record or clear all',async()=>{
 const {store,a,session}=await fixture(),r=createProjectMemoryReview(store),p=await session.prepare('peak-headroom'),{decision}=await session.approveReviewed(p.id);
 openProjectMemory(store,a).save(decision,{approved:true});const before=store.getItem(PROJECT_MEMORY_KEY);
 assert.throws(()=>r.clearAll({approved:true}),/STALE/);assert.throws(()=>r.clearScope(a,{approved:true}),/STALE/);assert.equal(store.getItem(PROJECT_MEMORY_KEY),before);
 const fresh=createProjectMemoryReview(store);assert.throws(()=>fresh.clearAll(),/REFUSED/);fresh.clearAll({approved:true});assert.equal(createProjectMemoryReview(store).recordCount,0);
});
test('AI07.05D malformed store inventory refuses without replacing corrupted bytes',()=>{
 const store=storage();for(const raw of ['{bad','{"schemaVersion":99,"projects":[]}','x'.repeat(262145)]){store.setItem(PROJECT_MEMORY_KEY,raw);assert.throws(()=>createProjectMemoryReview(store),/REFUSED/);assert.equal(store.getItem(PROJECT_MEMORY_KEY),raw);}
});
