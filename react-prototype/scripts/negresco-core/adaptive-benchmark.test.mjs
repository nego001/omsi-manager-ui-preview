import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const worker=fileURLToPath(new URL('./adaptive-benchmark-worker.mjs',import.meta.url));
const metrics=['queueMs','cpuMs','p50Ms','p95Ms','peakSampledRssBytes','peakReservedMiB','storageMs','lookupMs'];
function run(mode,scenario){
 const child=spawnSync(process.execPath,[worker,mode,scenario],{
  env:{...process.env,NODE_OPTIONS:'',UV_THREADPOOL_SIZE:'4'},encoding:'utf8',timeout:20000,maxBuffer:65536,windowsHide:true
 });
 assert.equal(child.error,undefined);assert.equal(child.status,0,child.stderr);assert.equal(child.signal,null);
 const r=JSON.parse(child.stdout.trim());
 assert.equal(r.schema,'NEGRESCO_CORE_BENCH_V1');assert.equal(r.mode,mode);assert.equal(r.scenario,scenario);
 assert.equal(r.jobs,12);assert.equal(r.iterations,40000);assert.equal(r.cacheHits,12);
 assert.equal(r.controlledHeadroom,true);assert.equal(r.osResourceLimitsEnforced,false);
 assert.equal(r.productionIntegrated,false);assert.equal(r.operationsEnabled,false);
 assert.match(r.resultDigest,/^[a-f0-9]{64}$/);assert.match(r.publicationDigest,/^[a-f0-9]{64}$/);
 for(const key of metrics)assert.ok(Number.isFinite(r[key])&&r[key]>=0,key);
 assert.ok(r.queueMs>0&&r.peakSampledRssBytes>=r.rssStartBytes&&r.p95Ms>=r.p50Ms);
 assert.equal(r.peakActive,mode==='adaptive'&&scenario==='restricted'?2:4);
 assert.equal(r.peakReservedMiB,r.peakActive*64);
 return r;
}
function median(values){
 const a=values.toSorted((x,y)=>x-y),i=Math.floor(a.length/2);
 return a.length%2?a[i]:(a[i-1]+a[i])/2;
}
let reference=null;
function verify(r){
 const identity=[r.resultDigest,r.publicationDigest];
 if(reference===null)reference=identity;
 assert.deepEqual(identity,reference);
}
for(const scenario of ['headroom','restricted']){
 test('paired fixed-workload benchmark: '+scenario,{timeout:240000},()=>{
  // Warm up each mode in separate processes, exclude from reported samples.
  verify(run('static',scenario));verify(run('adaptive',scenario));
  const pairs=[];
  for(let i=0;i<4;i++){
   const order=i%2?['adaptive','static']:['static','adaptive'];
   const rows=order.map(mode=>run(mode,scenario));rows.forEach(verify);
   const a=rows.find(x=>x.mode==='static'),b=rows.find(x=>x.mode==='adaptive');
   pairs.push({order,static:a,adaptive:b});
   console.log('NEGRESCO_BENCH_PAIR',JSON.stringify({scenario,pair:i+1,order,static:a,adaptive:b}));
  }
  const summary=Object.fromEntries(metrics.map(key=>[key,{
   staticMedian:median(pairs.map(p=>p.static[key])),adaptiveMedian:median(pairs.map(p=>p.adaptive[key])),
   pairedDeltaMedian:median(pairs.map(p=>p.adaptive[key]-p.static[key]))
  }]));
  console.log('NEGRESCO_BENCH_SUMMARY',JSON.stringify({scenario,pairs:4,excludedWarmups:2,
   identicalOutputs:true,summary,productionPerformanceProven:false}));
 });
}
