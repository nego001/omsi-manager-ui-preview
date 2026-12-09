import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedV4FixtureCore as make} from './integrated-v4-core.mjs';
import {MODULES,createFixtureSnapshot} from './snapshot.mjs';
const MiB=1024*1024,healthy=()=>({cpuSlots:5,freeBytes:512*MiB,totalBytes:1024*MiB});
function request(letter='a'){
 const sourceDigest=letter.repeat(64);
 return {scope:'synthetic-fixture',policyVersion:'1.0.0',fault:'none',
 input:{scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({
 moduleId,sourceDigest,ruleVersion:'1.0.0',state:'complete',
 evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))},
 charges:Object.fromEntries(MODULES.map(id=>[id,{bytes:10,entries:1,steps:1,depth:1}])),
 limits:{bytes:100,entries:10,steps:10,depth:3,durationMs:60000}};
}
function lab(t,probe=healthy,clock=()=>100){const c=make(probe,clock);t.after(()=>c.dispose());return c;}
const turn=()=>new Promise(r=>setImmediate(r));
test('V4 composition publishes once and reuses exact persisted cache after reopen with a new journal binding',async t=>{
 const c=lab(t),r=request(),a=await c.analyze(r);
 assert.equal(a.state,'completed');assert.equal(a.modulesExecuted,7);assert.equal(a.cacheDisposition,'stored');
 assert.deepEqual(a.snapshot,createFixtureSnapshot(r.input));
 assert.deepEqual(c.reopen().recovered,[]);
 const b=await c.analyze(r);assert.equal(b.cacheHit,true);assert.equal(b.modulesExecuted,0);
 assert.deepEqual(b.snapshot,a.snapshot);assert.equal(c.status().database.snapshotCount,1);
 assert.equal(c.status().journal.publications.length,2);
});
test('a cache hit does not refresh lifetime; new analysis after expiry executes all modules',async t=>{
 let now=100;const c=lab(t,healthy,()=>now),r=request();
 await c.analyze(r);now=60099;assert.equal((await c.analyze(r)).cacheHit,true);
 now=60100;const a=await c.analyze(r);assert.equal(a.cacheHit,false);assert.equal(a.modulesExecuted,7);
});
test('adaptive pause holds persisted running task, explicit refresh resumes same analysis',async t=>{
 let x={...healthy(),freeBytes:0};const c=lab(t,()=>x);
 const pending=c.analyze(request());await turn();
 assert.equal(c.status().queue.tasks[0].state,'running');assert.equal(c.status().adaptive.queue.queued,7);
 await assert.rejects(c.analyze(request('b')),/REFUSED/);
 assert.throws(()=>c.reopen(),/REFUSED/);x=healthy();c.refresh();
 assert.equal((await pending).state,'completed');
});
test('cancel paused analysis, wait for module promises, no publication or cache',async t=>{
 const c=lab(t,()=>({...healthy(),freeBytes:0})),pending=c.analyze(request());
 await turn();assert.equal(c.cancel(),true);assert.equal(c.status().queue.tasks[0].state,'cancelling');
 assert.equal(c.cancel(),false);const a=await pending;assert.equal(a.state,'cancelled');
 assert.equal(c.status().queue.tasks[0].state,'cancelled');assert.equal(c.status().database.snapshotCount,0);
 assert.equal(c.status().cache.entries,0);assert.deepEqual(c.reopen().recovered,[]);
});
test('paused analysis expires without indefinite waiting',async t=>{
 const c=lab(t,()=>({...healthy(),freeBytes:0})),r=request();r.limits.durationMs=30;
 assert.equal((await c.analyze(r)).state,'budget-refused');
 assert.equal(c.status().queue.tasks[0].state,'failed');assert.equal(c.status().database.snapshotCount,0);
});
test('module fault, shared budget and publication faults refuse without orphan output',async t=>{
 const c=lab(t);
 for(const fault of ['audio-failure','after-snapshot-insert','after-completion-event']){
  const r=request();r.fault=fault;assert.equal((await c.analyze(r)).state,'failed');
 }
 const r=request();r.limits.bytes=69;assert.equal((await c.analyze(r)).state,'budget-refused');
 assert.equal(c.status().database.snapshotCount,0);assert.equal(c.status().cache.entries,0);
 assert.equal(c.status().journal.publications.length,0);
 assert.equal((await c.analyze(request())).state,'completed');
});
test('refused source invalidates prior cache and changed policy triggers fresh work',async t=>{
 const c=lab(t),r=request();await c.analyze(r);
 r.policyVersion='2.0.0';assert.equal((await c.analyze(r)).modulesExecuted,7);
 r.input.gate='fixture-refused';assert.equal((await c.analyze(r)).state,'blocked');
 assert.equal(c.status().cache.entries,0);assert.equal(c.status().database.snapshotCount,1);
});
test('same-key contradictory evidence refuses reuse and preserves original publication',async t=>{
 const c=lab(t),r=request();await c.analyze(r);
 r.input.observations[2].evidence[0].game='ats';assert.equal((await c.analyze(r)).state,'conflict');
 assert.equal(c.status().cache.reason,'conflict');assert.equal(c.status().journal.publications.length,1);
});
