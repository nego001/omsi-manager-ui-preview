// A03-L07: fixed laboratory workload, fresh process per measured trial.
import assert from 'node:assert/strict';
import {pbkdf2,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {performance} from 'node:perf_hooks';
import {createFixtureQueue} from './queue.mjs';
import {createAdaptiveFixtureQueue} from './adaptive-resource.mjs';
import {createFixturePersistentCacheLab} from './publication.mjs';
import {MODULES,createFixtureSnapshot} from './snapshot.mjs';
const [mode,scenario]=process.argv.slice(2);
assert.equal(process.argv.length,4);
assert.ok(['static','adaptive'].includes(mode)&&['headroom','restricted'].includes(scenario));
const MiB=1024*1024,COUNT=12,ITERATIONS=40000;
const options={scope:'synthetic-fixture',maxParallelism:4,maxMemoryMiB:256,reserveCpuSlots:1,reserveMemoryMiB:128,workUnits:COUNT,maxJobs:COUNT};
// Identical controlled probe in each trial; not an actual host pressure measurement.
const sample={cpuSlots:scenario==='headroom'?5:3,freeBytes:(scenario==='headroom'?512:256)*MiB,totalBytes:1024*MiB};
const q=mode==='static'?createFixtureQueue({scope:options.scope,parallelism:4,memoryUnits:256,workUnits:COUNT,maxJobs:COUNT}):createAdaptiveFixtureQueue(options,()=>({...sample}));
const view=()=>mode==='static'?q.snapshot():q.snapshot().queue;
const derive=promisify(pbkdf2),results=Array(COUNT),latencies=Array(COUNT);
const rssStart=process.memoryUsage.rss();let peakRss=rssStart,peakActive=0,peakReserved=0;
function observe(){
 peakRss=Math.max(peakRss,process.memoryUsage.rss());
 const v=view();peakActive=Math.max(peakActive,v.active);peakReserved=Math.max(peakReserved,v.memoryReserved);
}
const cpuStart=process.cpuUsage(),start=performance.now();
const timer=setInterval(observe,5);
try{
 const pending=Array.from({length:COUNT},(_,i)=>{
  const submitted=performance.now();
  return q.enqueue({id:'bench-'+i,priority:'normal',memoryUnits:64,workUnits:1},async({signal})=>{
   assert.equal(signal.aborted,false);
   // Real bounded buffer allocation and asynchronous native crypto work.
   const bytes=Buffer.alloc(2*MiB,i+1);
   observe();
   const key=await derive(bytes,Buffer.from('negresco-benchmark-'+i),ITERATIONS,32,'sha256');
   assert.equal(signal.aborted,false);
   results[i]=createHash('sha256').update(bytes).update(key).digest('hex');
   latencies[i]=performance.now()-submitted;observe();
  });
 });
 const done=await Promise.all(pending);
 assert.ok(done.every(x=>x.state==='completed'));
}finally{clearInterval(timer);q.close();}
const queueMs=performance.now()-start,cpu=process.cpuUsage(cpuStart);
observe();
assert.equal(view().active,0);assert.equal(view().memoryReserved,0);
assert.equal(peakActive,mode==='adaptive'&&scenario==='restricted'?2:4);
assert.ok(peakReserved<=256&&results.every(x=>typeof x==='string'&&x.length===64));
const resultDigest=createHash('sha256').update(JSON.stringify(results)).digest('hex');
const sorted=latencies.toSorted((a,b)=>a-b);
const percentile=p=>sorted[Math.ceil(p*sorted.length)-1];
const p=createFixturePersistentCacheLab(()=>100);
let storageMs,lookupMs,cacheHits=0,publicationDigest;
try{
 const t=performance.now();
 p.open(4);const fixtures=[],ids=[];
 for(let i=0;i<COUNT;i++){
  const sourceDigest=results[i],input={scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
   observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion:'1.0.0',state:'complete',
    evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
  const expected=createFixtureSnapshot(input),taskId='bench-'+i;
  p.enqueue({taskId,priority:'normal',expectedSnapshotId:expected.snapshotId},'1.0.0');
  assert.equal(p.claimNext().taskId,taskId);
  const snapshot=p.complete(taskId,input);assert.equal(snapshot.snapshotId,expected.snapshotId);
  assert.equal(p.cachePublish(taskId),'stored');fixtures.push(input);ids.push(snapshot.snapshotId);
 }
 assert.equal(p.status().database.snapshotCount,COUNT);
 assert.equal(p.status().journal.publications.length,COUNT);
 p.close();assert.deepEqual(p.open(4).recovered,[]);
 storageMs=performance.now()-t;
 const lookupStart=performance.now();
 for(let i=0;i<COUNT;i++){
  assert.equal(p.cacheLookup('1.0.0',fixtures[i])?.snapshotId,ids[i]);cacheHits++;
 }
 lookupMs=performance.now()-lookupStart;
 publicationDigest=createHash('sha256').update(JSON.stringify(ids)).digest('hex');
}finally{p.dispose();}
const output={schema:'NEGRESCO_CORE_BENCH_V1',mode,scenario,jobs:COUNT,iterations:ITERATIONS,
 resultDigest,publicationDigest,cacheHits,queueMs,cpuMs:(cpu.user+cpu.system)/1000,
 p50Ms:percentile(.5),p95Ms:percentile(.95),rssStartBytes:rssStart,peakSampledRssBytes:peakRss,
 peakActive,peakReservedMiB:peakReserved,storageMs,lookupMs,
 controlledHeadroom:true,osResourceLimitsEnforced:false,productionIntegrated:false,operationsEnabled:false};
console.log(JSON.stringify(output));
