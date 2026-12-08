import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {BASELINE_WIRE_HASHES as hashes,validateFixtureOptimizationEvidence as validate,reconcileFixtureOptimizationEvidence as reconcile} from './omsi-optimization-closure.mjs';
import {recommendFixtureStrategy} from './omsi-strategy.mjs';
const revision='a'.repeat(40),scope='synthetic-fixture',sizes=['small','medium','large'],ops=['unified-analysis','revision-comparison'],patterns=['repeat','script-edit','asset-edit'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const seal=(v,key)=>{delete v[key];v[key]=hash(v);return v;};
const summary=n=>({min:n,median:n,p95:n,max:n});
const modes=['sequential','receipt-cache','incremental-assets'];
// Fabricated deterministic observations only test validation contracts, never constitute measured evidence.
function fixture(platform='linux'){
 const environment={platform,arch:'x64',node:'v22.0.0'},base={scope,revision,environment,operationsEnabled:false};
 const baseline=seal({...base,schema:'negresco.omsi-benchmark-fixture.v1',iterations:5,warmups:2,outputEquivalenceVerified:true,performanceImprovementVerified:false,
  cases:sizes.flatMap((size,i)=>ops.map((operation,j)=>({size,operation,wireSha256:hashes[i*2+j],samples:Array.from({length:5},()=>({elapsedNs:100})),elapsedNs:summary(100)})))},'benchmarkDigest');
 const strategy=seal({...base,schema:'negresco.omsi-strategy-benchmark-fixture.v1',iterations:3,warmupBatchesPerMode:1,maxRetainedBytes:16777216,minGainBps:1000,outputEquivalenceVerified:true,automaticRoutingEnabled:false,performanceImprovementVerified:false,
  cases:sizes.flatMap((size,i)=>patterns.map(pattern=>{
   const expectedWireHashes=Array.from({length:6},(_,j)=>pattern==='repeat'?hashes[i*2]:hash([size,pattern,j]));
   const observations=modes.map((mode,j)=>{
    const hits=j===0?0:j===1?(pattern==='repeat'?5:0):(pattern==='asset-edit'?0:5);
    const elapsedNs=j===0?100:j===1?50:95,maxRetainedBytes=j===0?0:100;
    return {mode,samples:Array.from({length:3},()=>({elapsedNs,maxRetainedBytes,hits,computations:6-hits})),samplesNs:Array(3).fill(elapsedNs),elapsedNs:summary(elapsedNs),maxRetainedBytes};
   });
   const recommendation=recommendFixtureStrategy(observations.map(({mode,samplesNs,maxRetainedBytes})=>({mode,samplesNs,maxRetainedBytes})),{minGainBps:1000,maxRetainedBytes:16777216});
   return {size,pattern,requestsPerBatch:6,uniqueReports:pattern==='repeat'?1:6,expectedWireHashes,observations,recommendation};
  }))},'benchmarkDigest');
 const parallel=seal({...base,schema:'negresco.omsi-parallel-benchmark-fixture.v1',iterations:3,includesWorkerStartup:true,outputEquivalenceVerified:true,performanceImprovementVerified:false,
  expectedWireHashes:[...hashes],jobs:sizes.flatMap(size=>ops.map(operation=>({size,operation}))),modes:[0,1,2,4].map(workers=>({workers,samplesNs:[100,100,100],elapsedNs:summary(100)}))},'benchmarkDigest');
 const memory=sizes.flatMap((size,i)=>['uncached','receipt-cache','incremental-assets'].map(mode=>seal({...base,schema:'negresco.omsi-memory-fixture.v1',mode,workload:{size},iterations:5,maxRetainedBytes:16777216,
  outputEquivalenceVerified:true,analysisOnlyPeakVerified:false,actualHeapBoundVerified:false,memoryReclamationVerified:false,finalProcessMaxRssKiB:100,
  samples:Array.from({length:5},()=>({wireSha256:hashes[i*2],retainedBytes:mode==='uncached'?0:1})),retentionBeforeClear:mode==='uncached'?null:{entries:1,retainedBytes:1},
  retentionAfterClear:mode==='uncached'?null:{entries:0,retainedBytes:0},clearedEntries:mode==='uncached'?0:1},'memoryDigest')));
 const s={scope,operationsEnabled:false};
 const stress={
  cache:seal({...s,schema:'negresco.omsi-cache-stress-fixture.v1',seed:20261129,steps:128,summary:{successes:89,refusals:28,clears:11,positiveControlPassed:true},
   outputEquivalenceVerified:true,cacheAfterClose:{retainedBytes:0},incrementalAfterClose:{retainedBytes:0}},'stressDigest'),
  membership:seal({...s,schema:'negresco.omsi-membership-stress-fixture.v1',seed:20261129,roots:32,rows:24576,memberships:261812,filterOracleMatched:true},'stressDigest'),
  workers:seal({...s,schema:'negresco.omsi-worker-stress-fixture.v1',cancellations:Array.from({length:4},()=>({state:'cancelled',active:0,retainedBytes:0})),failedBatch:{state:'refused'},
   recovery:{completed:16,peakActive:4,wireSha256:hashes[0]},outputEquivalenceVerified:true},'stressDigest')
 };
 return {platform,baseline,strategy,parallel,memory,stress};
}
const refuse=/NEGRESCO_OMSI_OPTIMIZATION_CLOSURE_REFUSED/;
test('validation of a complete fabricated contract fixture yields summary only',()=>{const r=validate(fixture(),revision);assert.equal(r.strategies.length,9);assert.equal(r.memoryDigests.length,9);assert.equal(r.sourceAuthenticityVerified,false);});
test('two platform contract fixtures reconcile with no production authority',()=>{const r=reconcile([fixture('win32'),fixture()],revision);assert.deepEqual(r.platforms.map(p=>p.platform),['linux','win32']);assert.equal(r.matchedStrategyReportOccurrences,54);assert.equal(r.matchedBaselineReports,6);assert.equal(r.releaseAuthorized,false);});
test('same platform twice refused',()=>assert.throws(()=>reconcile([fixture(),fixture()],revision),refuse));
test('missing platform bundle refused',()=>assert.throws(()=>reconcile([fixture()],revision),refuse));
test('revision mismatch refused even when digest is recomputed',()=>{const f=fixture();f.baseline.revision='b'.repeat(40);seal(f.baseline,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('invalid digest refused',()=>{const f=fixture();f.strategy.benchmarkDigest='0'.repeat(64);assert.throws(()=>validate(f,revision),refuse);});
test('pinned baseline mismatch refused after rehashing',()=>{const f=fixture();f.baseline.cases[0].wireSha256='0'.repeat(64);seal(f.baseline,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('baseline missing case refused',()=>{const f=fixture();f.baseline.cases.pop();seal(f.baseline,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('altered sample summary refused after rehashing',()=>{const f=fixture();f.strategy.cases[0].observations[0].elapsedNs.median=1;seal(f.strategy,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('altered recommendation refused after rehashing',()=>{const f=fixture();f.strategy.cases[0].recommendation={...f.strategy.cases[0].recommendation,mode:'sequential'};seal(f.strategy,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('incorrect cache counters refused',()=>{const f=fixture();f.strategy.cases[0].observations[1].samples[0].hits=0;seal(f.strategy,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('over-budget retention refused',()=>{const f=fixture();f.strategy.cases[0].observations[1].samples[0].maxRetainedBytes=16777217;seal(f.strategy,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('cross-platform changed-input hash mismatch refused',()=>{const a=fixture(),b=fixture('win32');b.strategy.cases[1].expectedWireHashes[0]='f'.repeat(64);seal(b.strategy,'benchmarkDigest');assert.throws(()=>reconcile([a,b],revision),refuse);});
test('parallel mode missing refused',()=>{const f=fixture();f.parallel.modes.pop();seal(f.parallel,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);});
test('memory case missing refused',()=>{const f=fixture();f.memory.pop();assert.throws(()=>validate(f,revision),refuse);});
test('memory cleanup evidence failure refused',()=>{const f=fixture();f.memory[1].retentionAfterClear.retainedBytes=1;seal(f.memory[1],'memoryDigest');assert.throws(()=>validate(f,revision),refuse);});
test('stress membership count changed refused',()=>{const f=fixture();f.stress.membership.memberships--;seal(f.stress.membership,'stressDigest');assert.throws(()=>validate(f,revision),refuse);});
test('worker recovery incomplete refused',()=>{const f=fixture();f.stress.workers.recovery.completed=15;seal(f.stress.workers,'stressDigest');assert.throws(()=>validate(f,revision),refuse);});
test('native or production authority cannot be inferred from evidence',()=>{const f=fixture();f.parallel.operationsEnabled=true;seal(f.parallel,'benchmarkDigest');assert.throws(()=>validate(f,revision),refuse);const r=reconcile([fixture(),fixture('win32')],revision);for(const k of ['sourceAuthenticityVerified','actualHeapBoundVerified','performanceImprovementVerified','nativeIsolationVerified','automaticRoutingEnabled','realReadsPerformed','productionAdmissionAvailable','releaseAuthorized','operationsEnabled'])assert.equal(r[k],false);});
test('environment incompatibility refused',()=>{const f=fixture('win32');for(const v of [f.baseline,f.parallel,f.strategy,...f.memory]){v.environment={...v.environment,node:'v23.0.0'};seal(v,v.schema.includes('memory')?'memoryDigest':'benchmarkDigest');}assert.throws(()=>reconcile([fixture(),f],revision),refuse);});
test('closure immutable and hash binds all summary evidence',()=>{const r=reconcile([fixture(),fixture('win32')],revision),{closureDigest,...body}=r;assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.platforms[0].strategies[0].hashes));assert.equal(closureDigest,hash(body));});
