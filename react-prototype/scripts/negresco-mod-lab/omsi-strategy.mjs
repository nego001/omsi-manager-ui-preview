// F4.06A.9: paired, bounded synthetic strategy measurements; advisory only.
import {createHash} from 'node:crypto';
import {createFixtureBenchmarkWorkload,summarizeFixtureBenchmarkSamples} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
import {createFixtureModCache} from './omsi-cache.mjs';
import {createFixtureIncrementalAnalyzer} from './omsi-incremental.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_STRATEGY_REFUSED');};
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const modes=['sequential','receipt-cache','incremental-assets'];
const sizes=['small','medium','large'],patterns=['repeat','script-edit','asset-edit'];
const MAX_RETAINED=16*1024*1024;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function array(v,max){
 if(!Array.isArray(v)||v.length<1||v.length>max||Reflect.ownKeys(v).length!==v.length+1)refuse();
 return Array.from({length:v.length},(_,i)=>{const d=Object.getOwnPropertyDescriptor(v,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();return d.value;});
}
function selection(v,allowed){
 const a=array(v,allowed.length);if(new Set(a).size!==a.length||a.some(x=>!allowed.includes(x)))refuse();return a;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
export function createFixtureStrategySequence(size,pattern){
 if(!sizes.includes(size)||!patterns.includes(pattern))refuse();
 return Array.from({length:6},(_,i)=>{
  const q=createFixtureBenchmarkWorkload(size,'unified-analysis').request;
  if(pattern==='script-edit'){
   const f=q.input.files.find(f=>f.path.endsWith('/main.osc'));
   f.bytes=Buffer.concat([f.bytes,Buffer.from("\n' synthetic revision "+i+"\n")]);
  }else if(pattern==='asset-edit'){
   const f=q.input.files.find(f=>f.path.endsWith('/engine.wav'));
   f.bytes[44]=i;
  }
  return q;
 });
}
// This helper accepts observations, not proof of their origin. No operational authority.
export function recommendFixtureStrategy(observations,policy){
 const p=exact(policy,['minGainBps','maxRetainedBytes']);
 if(!int(p.minGainBps,0,10000)||!int(p.maxRetainedBytes,0,MAX_RETAINED))refuse();
 const rows=array(observations,3).map(v=>{
  const r=exact(v,['mode','samplesNs','maxRetainedBytes']);
  if(!modes.includes(r.mode)||!int(r.maxRetainedBytes,0,MAX_RETAINED))refuse();
  const samples=array(r.samplesNs,5);
  if(samples.some(n=>!int(n,1,Number.MAX_SAFE_INTEGER)))refuse();
  return {mode:r.mode,samplesNs:samples,maxRetainedBytes:r.maxRetainedBytes,elapsedNs:summarizeFixtureBenchmarkSamples(samples)};
 });
 if(rows.length!==3||new Set(rows.map(r=>r.mode)).size!==3||rows.some(r=>r.samplesNs.length!==rows[0].samplesNs.length))refuse();
 const base=rows.find(r=>r.mode==='sequential');
 if(base.maxRetainedBytes!==0)refuse();
 const eligible=rows.filter(r=>r.mode!=='sequential'&&r.samplesNs.length>=3&&r.maxRetainedBytes<=p.maxRetainedBytes&&
  r.elapsedNs.median<base.elapsedNs.median&&
  (base.elapsedNs.median-r.elapsedNs.median)/base.elapsedNs.median*10000>=p.minGainBps&&r.elapsedNs.p95<=base.elapsedNs.p95)
  .sort((a,b)=>a.elapsedNs.median-b.elapsedNs.median||a.maxRetainedBytes-b.maxRetainedBytes||modes.indexOf(a.mode)-modes.indexOf(b.mode));
 return Object.freeze({mode:eligible[0]?.mode??'sequential',
  reason:eligible.length?'observed-median-gain-with-no-p95-regression':base.samplesNs.length<3?'insufficient-samples':'no-candidate-meets-policy',
  minGainBps:p.minGainBps,maxRetainedBytes:p.maxRetainedBytes,advisoryOnly:true,observationsAuthenticated:false,operationsEnabled:false});
}
export function compareFixtureStrategies(config){
 try{
  const c=exact(config,['scope','sizes','patterns','iterations','maxRetainedBytes','minGainBps','revision']);
  if(c.scope!=='synthetic-fixture'||!int(c.iterations,1,5)||!int(c.maxRetainedBytes,1,MAX_RETAINED)||!int(c.minGainBps,0,10000)||
   !(c.revision===null||(typeof c.revision==='string'&&/^[a-f0-9]{40}$/.test(c.revision))))refuse();
  const selectedSizes=selection(c.sizes,sizes),selectedPatterns=selection(c.patterns,patterns),cases=[];
  for(const size of selectedSizes)for(const pattern of selectedPatterns){
   const requests=createFixtureStrategySequence(size,pattern);
   const reference=requests.map(q=>runFixtureModAnalysis(q));
   const expectedWireHashes=reference.map(r=>r.wireSha256);
   function sample(mode){
    // Fresh owner on every sample; request construction and reference derivation outside timing.
    const start=process.hrtime.bigint();
    const owner=mode==='receipt-cache'?createFixtureModCache({scope:c.scope,maxEntries:6,maxRetainedBytes:c.maxRetainedBytes}):
     mode==='incremental-assets'?createFixtureIncrementalAnalyzer({scope:c.scope,maxEntries:32,maxRetainedBytes:c.maxRetainedBytes}):null;
    let maxRetainedBytes=0,hits=0,computations=0;
    const wires=[];
    try{
     for(const q of requests){
      const result=owner?owner.analyze(q):runFixtureModAnalysis(q),receipt=mode==='incremental-assets'?result.receipt:result;
      if(receipt.operationsEnabled!==false||receipt.realReadsPerformed!==false)refuse();
      wires.push(receipt.reportWire);
      const s=owner?.status();
      maxRetainedBytes=Math.max(maxRetainedBytes,s?.retainedBytes??0);
      if(mode==='incremental-assets'){hits+=result.stats.hits;computations+=result.stats.computations;}
      if(mode==='receipt-cache'){hits=s.hits;computations=s.misses;}
      if(mode==='sequential')computations++;
     }
    }finally{if(owner)owner.close();}
    const elapsedNs=Number(process.hrtime.bigint()-start);
    if(!int(elapsedNs,1,Number.MAX_SAFE_INTEGER)||maxRetainedBytes>c.maxRetainedBytes||
     wires.length!==reference.length||wires.some((v,i)=>v!==reference[i].reportWire))refuse();
    return {elapsedNs,maxRetainedBytes,hits,computations};
   }
   const measured=new Map(modes.map(m=>[m,[]]));
   for(const mode of modes)sample(mode); // one warmup batch per mode, not included
   for(let i=0;i<c.iterations;i++){
    const order=modes.slice(i%modes.length).concat(modes.slice(0,i%modes.length));
    for(const mode of order)measured.get(mode).push(sample(mode));
   }
   const observations=modes.map(mode=>{
    const samples=measured.get(mode),samplesNs=samples.map(s=>s.elapsedNs);
    return {mode,samples,samplesNs,elapsedNs:summarizeFixtureBenchmarkSamples(samplesNs),maxRetainedBytes:Math.max(...samples.map(s=>s.maxRetainedBytes))};
   });
   const recommendation=recommendFixtureStrategy(observations.map(({mode,samplesNs,maxRetainedBytes})=>({mode,samplesNs,maxRetainedBytes})),
    {minGainBps:c.minGainBps,maxRetainedBytes:c.maxRetainedBytes});
   cases.push({size,pattern,requestsPerBatch:requests.length,uniqueReports:new Set(expectedWireHashes).size,expectedWireHashes,observations,recommendation});
  }
  const body={schema:'negresco.omsi-strategy-benchmark-fixture.v1',scope:c.scope,revision:c.revision,
   environment:{platform:process.platform,arch:process.arch,node:process.version},iterations:c.iterations,warmupBatchesPerMode:1,
   maxRetainedBytes:c.maxRetainedBytes,minGainBps:c.minGainBps,cases,
   measurementPolicy:'same-process-rotated-mode-order-fresh-cache-per-batch-including-owner-setup-and-close',
   parallelPolicy:'separate-fixed-workload-benchmark-no-worker-routing-in-this-lab',
   outputEquivalenceVerified:true,actualHeapBoundVerified:false,performanceImprovementVerified:false,automaticRoutingEnabled:false,
   nativeIsolationVerified:false,realReadsPerformed:false,operationsEnabled:false};
  return freeze({...body,benchmarkDigest:hash(body)});
 }catch{refuse();}
}
