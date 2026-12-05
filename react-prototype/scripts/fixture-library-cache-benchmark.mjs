// Cold/warm SQLite cache benchmark. Separate processes, same dataset and query.
// Cold = reopened DB with empty in-process cache, not a cold OS disk cache.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createFixtureDatabaseLab} from './negresco-core/database.mjs';
import {MODULES} from './negresco-core/snapshot.mjs';
const cases=[8,128,256],WARMUP=5,SAMPLES=21;
const fixture=i=>{
 const sourceDigest=i.toString(16).padStart(64,'0');
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({
 moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]
 }))};
};
const q={game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null};
function run(count,mode){
 assert.ok(cases.includes(count)&&['cold','warm'].includes(mode));
 assert.equal(typeof global.gc,'function');
 const d=createFixtureDatabaseLab();
 try{
  d.open(3);
  for(let i=0;i<count;i+=32)d.putBatch(Array.from({length:Math.min(32,count-i)},(_,j)=>fixture(i+j)));
  const first=d.queryLibrary(q);
  assert.equal(first.sourceCount,count);assert.equal(first.recordedOccurrences,count);
  assert.equal(first.returnedCount,Math.min(count,32));assert.equal(first.operationsEnabled,false);
  function measure(){
   if(mode==='cold'){d.close();d.open(3);}
   const before=d.libraryCacheStatus();
   const start=performance.now();const result=d.queryLibrary(q);const ms=performance.now()-start;
   const after=d.libraryCacheStatus();
   assert.deepEqual(result,first);
   assert.equal(after.builds-before.builds,mode==='cold'?1:0);
   assert.equal(after.hits-before.hits,mode==='warm'?1:0);
   return ms;
  }
  for(let i=0;i<WARMUP;i++)measure();
  global.gc();
  const before=process.memoryUsage(),samples=[];
  const countersBefore=d.libraryCacheStatus();
  for(let i=0;i<SAMPLES;i++)samples.push(measure());
  const after=process.memoryUsage(),countersAfter=d.libraryCacheStatus();
  global.gc();const retained=process.memoryUsage();
  samples.sort((a,b)=>a-b);
  assert.ok(samples.every(x=>Number.isFinite(x)&&x>=0));
  return {uniqueSnapshots:count,mode,warmups:WARMUP,samples:SAMPLES,
   medianMs:samples[Math.floor(SAMPLES/2)],p95Ms:samples[Math.ceil(SAMPLES*.95)-1],
   heapBeforeBytes:before.heapUsed,heapAfterBatchBytes:after.heapUsed,heapAfterGcBytes:retained.heapUsed,
   processMaxRssKiB:process.resourceUsage().maxRSS,builds:countersAfter.builds-countersBefore.builds,
   hits:countersAfter.hits-countersBefore.hits,reportDigest:first.reportDigest,indexDigest:first.indexDigest};
 }finally{d.dispose();}
}
if(process.argv[2]==='--case'){
 assert.equal(process.argv.length,5);
 console.log(JSON.stringify(run(Number(process.argv[3]),process.argv[4])));
}else{
 assert.equal(process.argv.length,2);
 const results=[];
 for(const count of cases){
  const pair=[];
  for(const mode of ['cold','warm']){
   const child=spawnSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'--case',String(count),mode],
    {encoding:'utf8',timeout:60000,maxBuffer:1024*1024,windowsHide:true});
   assert.ifError(child.error);assert.equal(child.status,0,child.stderr);assert.equal(child.signal,null);
   const result=JSON.parse(child.stdout);assert.equal(result.uniqueSnapshots,count);assert.equal(result.mode,mode);
   pair.push(result);results.push(result);
  }
  assert.equal(pair[0].reportDigest,pair[1].reportDigest);assert.equal(pair[0].indexDigest,pair[1].indexDigest);
 }
 console.log(JSON.stringify({schema:'negresco.fixture-sqlite-cache-benchmark.v1',scope:'synthetic-fixture',
 platform:process.platform,arch:process.arch,node:process.version,
 measurement:'SQLite first-page query; cold index cleared by close/reopen outside timer; warm index reused; both reread and hash rows',
 memoryNote:'maxRSS includes setup; heap observations are not peak; OS page cache not flushed',
 productionDatabase:false,realReadsPerformed:false,operationsEnabled:false,results},null,2));
}
