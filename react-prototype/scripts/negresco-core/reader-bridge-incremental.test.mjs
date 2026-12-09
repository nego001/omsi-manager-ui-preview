import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedIncrementalReaderLab as make,createFixtureReaderBridge as conventional} from './reader-bridge.mjs';
import {createFixturePersistentCacheLab} from './publication.mjs';
const MiB=1024*1024;
const healthy=()=>({cpuSlots:5,freeBytes:512*MiB,totalBytes:1024*MiB});
const pause=()=>({...healthy(),freeBytes:0});
const options={scope:'synthetic-fixture',maxJobs:16};
const turn=()=>new Promise(r=>setImmediate(r));
function request(){return {scope:'synthetic-fixture',roots:['a.sui'],files:[
 {path:'a.sui',bytes:Buffer.from('@include "b.sui"'),cfgKind:null},
 {path:'b.sui',bytes:Buffer.from('value: 1'),cfgKind:null}
 ],encoding:'utf-8',textureRoots:[],limits:{maxBytes:8192,maxEntries:16,maxReferences:16,maxGraphBytes:65536,maxFindings:16,maxReportBytes:65536},
 budget:{bytes:8192,entries:16,steps:128,depth:32,durationMs:10000}};}
function lab(t,probe=healthy){const a=make(options,probe);t.after(()=>a.dispose());return a;}
test('integrated incremental reader retains identical diagnostic evidence and records incomplete snapshots only',async t=>{
 const a=lab(t),b=conventional(options);t.after(()=>b.dispose());
 const r=request(),baseline=(await b.analyze(r)).report,x=await a.analyze(r),y=await a.analyze(r);
 assert.equal(x.state,'fixture-report-ready');assert.equal(y.state,'fixture-report-ready');
 assert.deepEqual(x.report.snapshot,baseline.snapshot);assert.deepEqual(x.report.fusion,baseline.fusion);
 assert.deepEqual(y.report,x.report);assert.equal(x.metrics.parserCalls,2);assert.equal(y.metrics.parserCalls,0);
 assert.equal(y.metrics.reusedParses,2);assert.equal(x.report.snapshot.status,'incomplete');
 assert.equal(x.report.cacheEligible,false);assert.equal(x.report.persistencePerformed,true);
 assert.equal(x.historySnapshotPersisted,true);assert.equal(x.fullReportPersisted,false);
 assert.equal(a.status().history.snapshotCount,1);assert.equal(a.status().publicationV4Connected,false);
 const h=a.historicalSource(x.report.snapshot.sourceDigest);assert.equal(h.recordedOccurrences,2);
 assert.equal(h.entries[0].historyComplete,true);
 assert.deepEqual(a.historicalSnapshot(x.report.snapshot.snapshotId),x.report.snapshot);
});
test('reopen preserves historical snapshots but clears memo and revokes live report handles',async t=>{
 const a=lab(t),r=request(),x=await a.analyze(r);assert.ok(a.verify(x.report));
 a.reopen();assert.equal(a.verify(x.report),false);
 assert.deepEqual(a.historicalSnapshot(x.report.snapshot.snapshotId),x.report.snapshot);
 assert.throws(()=>a.project(x.report,{sector:'library',offset:0,limit:0}),/REFUSED/);
 const y=await a.analyze(r);assert.equal(y.metrics.parserCalls,2);assert.equal(y.metrics.reusedParses,0);
 assert.equal(a.historicalSource(y.report.snapshot.sourceDigest).recordedOccurrences,2);
});
test('adaptive pause keeps history empty until explicit refresh and successful analysis',async t=>{
 let sample=pause();const a=lab(t,()=>sample),pending=a.analyze(request());await turn();
 assert.equal(a.status().adaptive.queue.queued,1);assert.equal(a.status().history.snapshotCount,0);
 await assert.rejects(a.analyze(request()),/REFUSED/);assert.throws(()=>a.reopen(),/REFUSED/);
 sample=healthy();a.refresh();const x=await pending;assert.equal(x.state,'fixture-report-ready');
 assert.equal(a.status().history.snapshotCount,1);
});
test('cancellation of paused work never persists or reuses refused result',async t=>{
 let sample=pause();const a=lab(t,()=>sample),p=a.analyze(request());await turn();
 assert.equal(a.cancel(),true);const x=await p;assert.equal(x.state,'cancelled');assert.equal(x.report,null);
 assert.equal(a.status().history.snapshotCount,0);sample=healthy();assert.equal((await a.analyze(request())).metrics.parserCalls,2);
});
test('paused work has cooperative deadline and no historical publication',async t=>{
 const a=lab(t,pause),r=request();r.budget.durationMs=30;
 const x=await a.analyze(r);assert.equal(x.state,'budget-refused');assert.equal(x.report,null);
 assert.equal(a.status().history.snapshotCount,0);
});
test('budget refusal and report cap failure do not change history and clear local memo',async t=>{
 const a=lab(t),r=request(),x=await a.analyze(r);
 const tiny=request();tiny.budget.bytes=1;assert.equal((await a.analyze(tiny)).state,'budget-refused');
 const capped=request();capped.limits.maxReportBytes=1;assert.equal((await a.analyze(capped)).state,'failed');
 assert.equal(a.historicalSource(x.report.snapshot.sourceDigest).recordedOccurrences,1);
 const y=await a.analyze(r);assert.equal(y.metrics.parserCalls,2);assert.equal(y.metrics.reusedParses,0);
});
test('changed source gives a new incomplete snapshot and fresh findings, same live lineage projections',async t=>{
 const a=lab(t),r=request(),x=await a.analyze(r);r.files.pop();
 const y=await a.analyze(r);assert.equal(y.metrics.reusedParses,1);
 assert.ok(y.report.fusion.findings.some(f=>f.code==='MISSING_REFERENCE'));
 assert.notEqual(x.report.snapshot.snapshotId,y.report.snapshot.snapshotId);
 assert.equal(a.status().history.snapshotCount,2);
 assert.deepEqual(a.planImpact(x.report,y.report).affectedRoots,['a.sui']);
 for(const sector of ['library','diagnostics','planner','studio']){
  const p=a.project(y.report,{sector,offset:0,limit:sector==='diagnostics'?64:0});
  assert.equal(p.core.snapshotId,y.report.snapshot.snapshotId);assert.equal(p.operationsEnabled,false);
 }
});
test('V4 publication and cache still explicitly reject incomplete Reader snapshot',async t=>{
 const a=lab(t),r=(await a.analyze(request())).report.snapshot,p=createFixturePersistentCacheLab(()=>100);t.after(()=>p.dispose());p.open(4);
 const input={scope:r.scope,sourceDigest:r.sourceDigest,gate:r.gate,observations:r.observations};
 p.enqueue({taskId:'reader',priority:'normal',expectedSnapshotId:r.snapshotId},'1.0.0');
 assert.equal(p.claimNext().taskId,'reader');assert.throws(()=>p.complete('reader',input),/REFUSED/);
 p.transition('reader','failed');assert.throws(()=>p.cachePublish('reader'),/REFUSED/);
 assert.equal(p.status().database.snapshotCount,0);assert.equal(p.cacheStatus().entries,0);
});
