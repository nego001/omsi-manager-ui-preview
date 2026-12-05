// F4.06A.5: process-level high-water evidence and bounded retention, no OS enforcement.
import {createHash} from 'node:crypto';
import {createFixtureBenchmarkWorkload} from './omsi-benchmark.mjs';
import {runFixtureModAnalysis} from './omsi-admission.mjs';
import {createFixtureModCache} from './omsi-cache.mjs';
import {createFixtureIncrementalAnalyzer} from './omsi-incremental.mjs';
const refuse=()=>{throw Error('NEGRESCO_OMSI_MEMORY_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sha=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const MAX=16*1024*1024;
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function freeze(v){if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
export function captureFixtureMemory(){
 const m=process.memoryUsage(),r=process.resourceUsage();
 const v={rssBytes:m.rss,heapTotalBytes:m.heapTotal,heapUsedBytes:m.heapUsed,externalBytes:m.external,arrayBuffersBytes:m.arrayBuffers,
  processMaxRssKiB:r.maxRSS};
 if(Object.values(v).some(n=>!int(n,0,Number.MAX_SAFE_INTEGER)))refuse();
 return Object.freeze(v);
}
export function runFixtureMemoryLab(config){
 try{
  const c=exact(config,['scope','size','mode','iterations','maxRetainedBytes','revision']);
  if(c.scope!=='synthetic-fixture'||!['small','medium','large'].includes(c.size)||!['uncached','receipt-cache','incremental-assets'].includes(c.mode)||
   !int(c.iterations,1,10)||!int(c.maxRetainedBytes,1,MAX)||
   !(c.revision===null||(typeof c.revision==='string'&&/^[a-f0-9]{40}$/.test(c.revision))))refuse();
  const initial=captureFixtureMemory();
  const {request,metadata}=createFixtureBenchmarkWorkload(c.size,'unified-analysis');
  const owner=c.mode==='receipt-cache'?createFixtureModCache({scope:c.scope,maxEntries:4,maxRetainedBytes:c.maxRetainedBytes}):
   c.mode==='incremental-assets'?createFixtureIncrementalAnalyzer({scope:c.scope,maxEntries:32,maxRetainedBytes:c.maxRetainedBytes}):null;
  const ready=captureFixtureMemory(),samples=[];
  let expected=null;
  try{
   for(let i=0;i<c.iterations;i++){
    // Same workload on each iteration; receipt cache measures repeat hits, incremental mode
    // rebuilds the report while reusing successful per-file asset metadata.
    const before=captureFixtureMemory();
    const result=owner?owner.analyze(request):runFixtureModAnalysis(request);
    const receipt=c.mode==='incremental-assets'?result.receipt:result;
    if(receipt.operationsEnabled!==false||receipt.realReadsPerformed!==false)refuse();
    if(expected===null)expected=receipt.wireSha256;
    else if(receipt.wireSha256!==expected)refuse();
    const after=captureFixtureMemory(),status=owner?.status();
    samples.push({iteration:i+1,before,after,wireSha256:receipt.wireSha256,
     retainedEntries:status?.entries??0,retainedBytes:status?.retainedBytes??0});
   }
   const beforeClear=captureFixtureMemory(),retentionBeforeClear=owner?.status()??null;
   const clearedEntries=owner?owner.clear():0,afterClear=captureFixtureMemory(),retentionAfterClear=owner?.status()??null;
   if(retentionAfterClear&&(retentionAfterClear.entries!==0||retentionAfterClear.retainedBytes!==0))refuse();
   if(owner)owner.close();
   const afterClose=captureFixtureMemory();
   const body={schema:'negresco.omsi-memory-fixture.v1',scope:c.scope,revision:c.revision,
    environment:{platform:process.platform,arch:process.arch,node:process.version},mode:c.mode,workload:metadata,iterations:c.iterations,
    maxRetainedBytes:c.maxRetainedBytes,initial,ready,samples,beforeClear,afterClear,afterClose,retentionBeforeClear,retentionAfterClear,
    clearedEntries,finalProcessMaxRssKiB:afterClose.processMaxRssKiB,
    observedRssMaxBytes:Math.max(initial.rssBytes,ready.rssBytes,beforeClear.rssBytes,afterClear.rssBytes,afterClose.rssBytes,...samples.flatMap(s=>[s.before.rssBytes,s.after.rssBytes])),
    outputEquivalenceVerified:true,processLifetimeHighWaterMeasured:true,analysisOnlyPeakVerified:false,actualHeapBoundVerified:false,
    gcForced:false,memoryReclamationVerified:false,nativeIsolationVerified:false,realReadsPerformed:false,operationsEnabled:false};
   return freeze({...body,memoryDigest:sha(body)});
  }finally{if(owner)owner.close();}
 }catch{refuse();}
}
