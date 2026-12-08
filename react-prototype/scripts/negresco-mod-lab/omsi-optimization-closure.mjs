// F4.06A.10: reconcile synthetic benchmark evidence, never grant production authority.
import {createHash} from 'node:crypto';
import {summarizeFixtureBenchmarkSamples} from './omsi-benchmark.mjs';
import {recommendFixtureStrategy} from './omsi-strategy.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_OPTIMIZATION_CLOSURE_REFUSED');};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sizes=['small','medium','large'],patterns=['repeat','script-edit','asset-edit'],modes=['sequential','receipt-cache','incremental-assets'];
const ops=['unified-analysis','revision-comparison'];
export const BASELINE_WIRE_HASHES=Object.freeze([
 '1ee25e332906a51068b13505b509108e6f8fbc870ea80043a4a18f3945cd9a82','bcc5c47a21158fcecc3a042e536e4611e071d903e25e68043b9a6f1cb3d1b861',
 '5b08d2cbda653d5e150b9a945399fc6d0a77253887f46bf17038e8bf5224155c','60ade48185c58c4da733f0ed76f6b36da1d746719d8ff9f8d6db18e0aac544a8',
 '8eed209def0a26d755d176a5bfe6adc4aef6362c7025cabebbae72c6b61942d5','0b5c09fe986a4f511641f6e59d7d2fc4d020c61768406cc9c164c21eb55b11bd']);
const expectedCases=sizes.flatMap(size=>patterns.map(pattern=>size+':'+pattern));
const MAX_RETENTION=16777216;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function assertReport(r,schema,digestKey,revision,platform){
 if(!r||r.schema!==schema||r.scope!=='synthetic-fixture'||r.revision!==revision||r.environment?.platform!==platform||
  typeof r.environment?.arch!=='string'||typeof r.environment?.node!=='string'||r.operationsEnabled!==false)refuse();
 const {[digestKey]:digest,...body}=r;
 if(!hex(digest)||hash(body)!==digest)refuse();
}
function assertSamples(values,summary,n){
 if(!Array.isArray(values)||values.length!==n||values.some(v=>!int(v,1,Number.MAX_SAFE_INTEGER))||
  !same(summary,summarizeFixtureBenchmarkSamples(values)))refuse();
}
export function validateFixtureOptimizationEvidence(bundle,revision){
 try{
  if(typeof revision!=='string'||!/^[a-f0-9]{40}$/.test(revision))refuse();
  const b=exact(bundle,['platform','baseline','strategy','parallel','memory','stress']);
  if(!['linux','win32'].includes(b.platform))refuse();
  const p=b.platform,a=b.baseline,s=b.strategy,w=b.parallel;
  assertReport(a,'negresco.omsi-benchmark-fixture.v1','benchmarkDigest',revision,p);
  assertReport(s,'negresco.omsi-strategy-benchmark-fixture.v1','benchmarkDigest',revision,p);
  assertReport(w,'negresco.omsi-parallel-benchmark-fixture.v1','benchmarkDigest',revision,p);
  if(!same(a.environment,s.environment)||!same(a.environment,w.environment)||
   a.iterations!==5||a.warmups!==2||a.outputEquivalenceVerified!==true||a.performanceImprovementVerified!==false||
   s.iterations!==3||s.warmupBatchesPerMode!==1||s.maxRetainedBytes!==MAX_RETENTION||s.minGainBps!==1000||
   s.outputEquivalenceVerified!==true||s.automaticRoutingEnabled!==false||s.performanceImprovementVerified!==false||
   w.iterations!==3||w.includesWorkerStartup!==true||w.outputEquivalenceVerified!==true||w.performanceImprovementVerified!==false||
   !same(w.expectedWireHashes,BASELINE_WIRE_HASHES))refuse();
  if(!Array.isArray(a.cases)||a.cases.length!==6)refuse();
  a.cases.forEach((c,i)=>{
   if(c.size!==sizes[Math.floor(i/2)]||c.operation!==ops[i%2]||c.wireSha256!==BASELINE_WIRE_HASHES[i]||
    !Array.isArray(c.samples)||c.samples.length!==5)refuse();
   assertSamples(c.samples.map(t=>t.elapsedNs),c.elapsedNs,5);
  });
  if(!Array.isArray(w.modes)||!same(w.modes.map(m=>m.workers),[0,1,2,4])||
   !same(w.jobs,sizes.flatMap(size=>ops.map(operation=>({size,operation})))))refuse();
  w.modes.forEach(m=>assertSamples(m.samplesNs,m.elapsedNs,3));
  if(!Array.isArray(s.cases)||!same(s.cases.map(c=>c.size+':'+c.pattern),expectedCases))refuse();
  const strategies=s.cases.map(c=>{
   if(c.requestsPerBatch!==6||!Array.isArray(c.expectedWireHashes)||c.expectedWireHashes.length!==6||
    !c.expectedWireHashes.every(hex)||c.uniqueReports!==new Set(c.expectedWireHashes).size||
    c.uniqueReports!==(c.pattern==='repeat'?1:6)||
    (c.pattern==='repeat'&&c.expectedWireHashes[0]!==BASELINE_WIRE_HASHES[2*sizes.indexOf(c.size)])||
    !Array.isArray(c.observations)||!same(c.observations.map(o=>o.mode),modes))refuse();
   const observations=c.observations.map(o=>{
    assertSamples(o.samplesNs,o.elapsedNs,3);
    if(!Array.isArray(o.samples)||o.samples.length!==3||!same(o.samples.map(t=>t.elapsedNs),o.samplesNs))refuse();
    for(const t of o.samples){
     if(!int(t.maxRetainedBytes,0,MAX_RETENTION)||!int(t.hits,0,6)||!int(t.computations,0,6)||t.hits+t.computations!==6)refuse();
     const expectedHits=o.mode==='sequential'?0:o.mode==='receipt-cache'?(c.pattern==='repeat'?5:0):(c.pattern==='asset-edit'?0:5);
     if(t.hits!==expectedHits||(o.mode==='sequential'&&t.maxRetainedBytes!==0))refuse();
    }
    if(o.maxRetainedBytes!==Math.max(...o.samples.map(t=>t.maxRetainedBytes)))refuse();
    return {mode:o.mode,samplesNs:o.samplesNs,maxRetainedBytes:o.maxRetainedBytes};
   });
   const recommendation=recommendFixtureStrategy(observations,{minGainBps:1000,maxRetainedBytes:MAX_RETENTION});
   if(!same(recommendation,c.recommendation))refuse();
   return {case:c.size+':'+c.pattern,hashes:[...c.expectedWireHashes],recommendation:recommendation.mode};
  });
  if(!Array.isArray(b.memory)||b.memory.length!==9)refuse();
  const memoryModes=['uncached','receipt-cache','incremental-assets'];
  b.memory.forEach((m,i)=>{
   assertReport(m,'negresco.omsi-memory-fixture.v1','memoryDigest',revision,p);
   const size=sizes[Math.floor(i/3)],mode=memoryModes[i%3];
   if(!same(m.environment,a.environment)||m.mode!==mode||m.workload?.size!==size||m.iterations!==5||
    m.maxRetainedBytes!==MAX_RETENTION||m.outputEquivalenceVerified!==true||m.analysisOnlyPeakVerified!==false||
    m.actualHeapBoundVerified!==false||m.memoryReclamationVerified!==false||!int(m.finalProcessMaxRssKiB,0,Number.MAX_SAFE_INTEGER)||
    !Array.isArray(m.samples)||m.samples.length!==5||
    m.samples.some(t=>t.wireSha256!==BASELINE_WIRE_HASHES[2*sizes.indexOf(size)]||!int(t.retainedBytes,0,MAX_RETENTION)))refuse();
   if(mode==='uncached'){
    if(m.retentionBeforeClear!==null||m.retentionAfterClear!==null||m.clearedEntries!==0)refuse();
   }else if(m.retentionAfterClear?.entries!==0||m.retentionAfterClear?.retainedBytes!==0||!int(m.clearedEntries,1,32))refuse();
  });
  const t=exact(b.stress,['cache','membership','workers']);
  const schemas=['negresco.omsi-cache-stress-fixture.v1','negresco.omsi-membership-stress-fixture.v1','negresco.omsi-worker-stress-fixture.v1'];
  [t.cache,t.membership,t.workers].forEach((v,i)=>{
   const {stressDigest,...body}=v;
   if(v.schema!==schemas[i]||v.scope!=='synthetic-fixture'||v.operationsEnabled!==false||!hex(stressDigest)||hash(body)!==stressDigest)refuse();
  });
  if(t.cache.seed!==20261129||t.cache.steps!==128||t.cache.summary?.successes!==89||t.cache.summary?.refusals!==28||t.cache.summary?.clears!==11||
   t.cache.summary?.positiveControlPassed!==true||t.cache.outputEquivalenceVerified!==true||
   t.cache.cacheAfterClose?.retainedBytes!==0||t.cache.incrementalAfterClose?.retainedBytes!==0||
   t.membership.seed!==20261129||t.membership.roots!==32||t.membership.rows!==24576||t.membership.memberships!==261812||t.membership.filterOracleMatched!==true||
   t.workers.cancellations?.length!==4||t.workers.cancellations.some(v=>v.state!=='cancelled'||v.active!==0||v.retainedBytes!==0)||
   t.workers.failedBatch?.state!=='refused'||t.workers.recovery?.completed!==16||t.workers.recovery?.peakActive!==4||
   t.workers.recovery?.wireSha256!==BASELINE_WIRE_HASHES[0]||t.workers.outputEquivalenceVerified!==true)refuse();
  return freeze({platform:p,revision,environment:{...a.environment},strategies,baselineDigest:a.benchmarkDigest,strategyDigest:s.benchmarkDigest,
   parallelDigest:w.benchmarkDigest,memoryDigests:b.memory.map(m=>m.memoryDigest),stressDigests:[t.cache.stressDigest,t.membership.stressDigest,t.workers.stressDigest],
   sequentialParallelMedianNs:w.modes[0].elapsedNs.median,fastestWorkerMedianNs:Math.min(...w.modes.slice(1).map(m=>m.elapsedNs.median)),
   sourceAuthenticityVerified:false,operationsEnabled:false});
 }catch{refuse();}
}
export function reconcileFixtureOptimizationEvidence(bundles,revision){
 try{
  if(!Array.isArray(bundles)||bundles.length!==2)refuse();
  const [a,b]=bundles.map(v=>validateFixtureOptimizationEvidence(v,revision)).sort((x,y)=>x.platform<y.platform?-1:1);
  if(a.platform!=='linux'||b.platform!=='win32'||a.environment.node!==b.environment.node||a.environment.arch!==b.environment.arch||
   !same(a.strategies.map(s=>s.hashes),b.strategies.map(s=>s.hashes))||!same(a.stressDigests,b.stressDigests))refuse();
  const body={schema:'negresco.omsi-optimization-closure-fixture.v1',scope:'synthetic-fixture',revision,platforms:[a,b],
   matchedStrategyCases:9,matchedStrategyReportOccurrences:54,matchedBaselineReports:6,matchedStressDigests:3,
   recommendationsMayDiffer:true,syntheticEvidenceReconciled:true,sourceAuthenticityVerified:false,actualHeapBoundVerified:false,
   performanceImprovementVerified:false,nativeIsolationVerified:false,automaticRoutingEnabled:false,realReadsPerformed:false,
   productionAdmissionAvailable:false,releaseAuthorized:false,operationsEnabled:false};
  return freeze({...body,closureDigest:hash(body)});
 }catch{refuse();}
}
