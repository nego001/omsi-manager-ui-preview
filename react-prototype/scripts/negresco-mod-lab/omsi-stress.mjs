// F4.06A.8: deterministic bounded stress of the synthetic optimization laboratory.
import {createHash} from 'node:crypto';
import {createFixtureBenchmarkWorkload} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
import {createFixtureModCache} from './omsi-cache.mjs';
import {createFixtureIncrementalAnalyzer} from './omsi-incremental.mjs';
import {indexVariantRows} from './omsi-variant-index.mjs';
import {startFixtureParallelBatch} from './omsi-parallel.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_STRESS_REFUSED');};
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s;};}
function fixture(i){
 const q=createFixtureBenchmarkWorkload('small','unified-analysis').request;
 const f=q.input.files.find(f=>f.path.endsWith('/vars.txt'));
 f.bytes=Buffer.from(i%2?'speed':'rpm');
 const audio=q.input.files.find(f=>f.path.endsWith('/engine.wav'));
 audio.bytes[44]=i%3;
 q.input.thresholds.audioStoredBytes=32+i;
 return q;
}
function mustRefuse(fn){
 let failed=false;try{fn();}catch{failed=true;}if(!failed)refuse();
}
function budget(s,maxEntries,maxRetainedBytes){
 if(!int(s.entries,0,maxEntries)||!int(s.retainedBytes,0,maxRetainedBytes)||s.operationsEnabled!==false||s.realReadsPerformed!==false)refuse();
}
function report(body){return freeze({...body,stressDigest:hash(body)});}
export function stressFixtureCaches(config){
 const c=exact(config,['scope','seed','steps','maxEntries','maxRetainedBytes']);
 if(c.scope!=='synthetic-fixture'||!int(c.seed,0,4294967295)||!int(c.steps,1,128)||!int(c.maxEntries,1,8)||!int(c.maxRetainedBytes,1,4*1024*1024))refuse();
 const policy={scope:c.scope,maxEntries:c.maxEntries,maxRetainedBytes:c.maxRetainedBytes};
 const cache=createFixtureModCache(policy),inc=createFixtureIncrementalAnalyzer(policy),next=rng(c.seed);
 const expected=Array.from({length:6},(_,i)=>runFixtureModAnalysis(fixture(i)));
 const events=[];let successes=0,refusals=0,clears=0,maxCacheBytes=0,maxIncrementalBytes=0;
 try{
  for(let step=0;step<c.steps;step++){
   const choice=next()%11,i=next()%6;
   let action,wireSha256=null;
   if(choice===0){
    cache.clear();inc.clear();clears++;action='clear';
    if(cache.status().entries||inc.status().entries)refuse();
   }else if(choice<=2){
    const beforeCache=cache.status(),beforeInc=inc.status(),q=fixture(i);
    q.input.limits.maxReportBytes=1;
    mustRefuse(()=>cache.analyze(q));mustRefuse(()=>inc.analyze(q));refusals++;action='refuse-small-report';
    for(const [a,b] of [[beforeCache,cache.status()],[beforeInc,inc.status()]])
     if(a.entries!==b.entries||a.retainedBytes!==b.retainedBytes)refuse();
   }else{
    const a=cache.analyze(fixture(i)),b=inc.analyze(fixture(i)).receipt,e=expected[i];
    if(a.reportWire!==e.reportWire||b.reportWire!==e.reportWire||a.wireSha256!==e.wireSha256||b.wireSha256!==e.wireSha256)refuse();
    successes++;action='analyze';wireSha256=e.wireSha256;
   }
   const cs=cache.status(),is=inc.status();budget(cs,c.maxEntries,c.maxRetainedBytes);budget(is,c.maxEntries,c.maxRetainedBytes);
   maxCacheBytes=Math.max(maxCacheBytes,cs.retainedBytes);maxIncrementalBytes=Math.max(maxIncrementalBytes,is.retainedBytes);
   events.push({step:step+1,action,fixture:i,wireSha256,cacheEntries:cs.entries,incrementalEntries:is.entries,
    cacheBytes:cs.retainedBytes,incrementalBytes:is.retainedBytes});
  }
  // A final positive control is mandatory regardless of the generated action sequence.
  const a=cache.analyze(fixture(0)),b=inc.analyze(fixture(0)).receipt;
  if(a.reportWire!==expected[0].reportWire||b.reportWire!==expected[0].reportWire)refuse();
  const cacheBeforeClose=cache.status(),incrementalBeforeClose=inc.status();
  budget(cacheBeforeClose,c.maxEntries,c.maxRetainedBytes);budget(incrementalBeforeClose,c.maxEntries,c.maxRetainedBytes);
  maxCacheBytes=Math.max(maxCacheBytes,cacheBeforeClose.retainedBytes);maxIncrementalBytes=Math.max(maxIncrementalBytes,incrementalBeforeClose.retainedBytes);
  cache.close();inc.close();
  const cacheAfterClose=cache.status(),incrementalAfterClose=inc.status();
  if(cacheAfterClose.entries||cacheAfterClose.retainedBytes||incrementalAfterClose.entries||incrementalAfterClose.retainedBytes)refuse();
  return report({schema:'negresco.omsi-cache-stress-fixture.v1',scope:c.scope,seed:c.seed,steps:c.steps,
   policy,events,summary:{successes,refusals,clears,positiveControlPassed:true,maxCacheBytes,maxIncrementalBytes},
   cacheBeforeClose,incrementalBeforeClose,cacheAfterClose,incrementalAfterClose,
   outputEquivalenceVerified:true,actualHeapBoundVerified:false,realReadsPerformed:false,operationsEnabled:false});
 }finally{cache.close();inc.close();}
}
export function stressFixtureMembership(config){
 const c=exact(config,['scope','seed','roots','rows']);
 if(c.scope!=='synthetic-fixture'||!int(c.seed,0,4294967295)||!int(c.roots,1,32)||!int(c.rows,0,24576))refuse();
 const next=rng(c.seed),roots=Array.from({length:c.roots},(_,i)=>'variant-'+i);
 const rows=Array.from({length:c.rows},(_,id)=>({id,affectedVariants:roots.filter(()=>((next()>>>16)%3)===0)}));
 const index=indexVariantRows(roots,rows),counts=[];let memberships=0;
 for(const root of roots){
  const a=index.get(root),b=rows.filter(v=>v.affectedVariants.includes(root));
  if(a.length!==b.length||a.some((v,i)=>v!==b[i]))refuse();
  counts.push({root,count:a.length});memberships+=a.length;
 }
 return report({schema:'negresco.omsi-membership-stress-fixture.v1',scope:c.scope,seed:c.seed,roots:c.roots,rows:c.rows,
  counts,memberships,sourceDigest:hash(rows),filterOracleMatched:true,operationsEnabled:false,realReadsPerformed:false});
}
const job=()=>({size:'small',operation:'unified-analysis'});
const batch=(jobs,maxWorkers,maxResultBytes=8388608)=>startFixtureParallelBatch({scope:'synthetic-fixture',jobs,maxWorkers,timeoutMs:30000,maxResultBytes});
async function rejected(h,state){
 let failed=false;try{await h.promise;}catch{failed=true;}
 const s=h.status();if(!failed||s.state!==state||s.active!==0||s.retainedBytes!==0)refuse();return s;
}
export async function stressFixtureWorkers(config){
 const c=exact(config,['scope','cancellations','maxWorkers']);
 if(c.scope!=='synthetic-fixture'||!int(c.cancellations,1,4)||!int(c.maxWorkers,1,4))refuse();
 const cancelled=[];
 for(let i=0;i<c.cancellations;i++){
  const h=batch(Array.from({length:16},job),c.maxWorkers);
  if(!h.cancel()||h.cancel())refuse();
  const s=await rejected(h,'cancelled');
  if(s.started!==c.maxWorkers||s.peakActive>c.maxWorkers)refuse();
  cancelled.push(s);
 }
 const failed=await rejected(batch([job(),job()],c.maxWorkers,1),'refused');
 const jobs=Array.from({length:16},job),h=batch(jobs,c.maxWorkers),result=await h.promise;
 const expected=runFixtureModAnalysis(createFixtureBenchmarkWorkload('small','unified-analysis').request);
 if(h.status().active!==0||result.results.length!==16||result.summary.peakActive>c.maxWorkers||
  result.results.some((r,i)=>r.id!==i+1||r.reportWire!==expected.reportWire||r.wireSha256!==expected.wireSha256))refuse();
 return report({schema:'negresco.omsi-worker-stress-fixture.v1',scope:c.scope,cancellations:cancelled,failedBatch:failed,
  recovery:{jobs:16,completed:result.summary.completed,peakActive:result.summary.peakActive,wireSha256:expected.wireSha256,
   reportBytes:result.summary.reportBytes,batchDigest:result.batchDigest},
  outputEquivalenceVerified:true,nativeIsolationVerified:false,globalConcurrencyBoundVerified:false,realReadsPerformed:false,operationsEnabled:false});
}
