// Synthetic-only benchmark. Fixed workloads, isolated child processes, no timing gates.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {MODULES} from './negresco-core/snapshot.mjs';
import {queryFixtureLibrary,queryWeightedFixtureLibrary,prepareWeightedFixtureLibrary} from './negresco-core/fixture-library-query.mjs';
const cases=[
 {id:'duplicate-heavy',unique:1,weight:128,paired:true},
 {id:'mixed',unique:8,weight:16,paired:true},
 {id:'all-distinct',unique:128,weight:1,paired:true},
 {id:'weighted-capacity',unique:256,weight:128,paired:false}
];
const fixture=i=>{
 const sourceDigest=i.toString(16).padStart(64,'0');
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({
 moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]
 }))};
};
const query={game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null};
const WARMUP=5,SAMPLES=21;
function run(c,mode){
 assert.ok(c&&(mode==='weighted'||mode==='prepared'||(mode==='legacy'&&c.paired)));
 assert.equal(typeof global.gc,'function');
 const rows=Array.from({length:c.unique},(_,i)=>({input:fixture(i),occurrences:c.weight}));
 const inputs=mode==='legacy'?rows.flatMap(r=>Array(r.occurrences).fill(r.input)):rows;
 const prepared=mode==='prepared'?prepareWeightedFixtureLibrary(rows):null;
 const fn=mode==='legacy'?queryFixtureLibrary:mode==='prepared'?(_inputs,q)=>prepared.query(q):queryWeightedFixtureLibrary;
 const first=fn(inputs,query);
 assert.equal(first.sourceCount,c.unique);assert.equal(first.returnedCount,Math.min(c.unique,32));assert.equal(first.operationsEnabled,false);
 for(let i=0;i<WARMUP;i++)assert.equal(fn(inputs,query).queryDigest,first.queryDigest);
 global.gc();
 const baseline=process.memoryUsage();
 const samples=[];let checksum=first.queryDigest;
 for(let i=0;i<SAMPLES;i++){
  const start=performance.now();const result=fn(inputs,query);const elapsed=performance.now()-start;
  assert.equal(result.queryDigest,checksum);samples.push(elapsed);
 }
 const after=process.memoryUsage();global.gc();const retained=process.memoryUsage();
 samples.sort((a,b)=>a-b);
 const report={case:c.id,mode,uniqueSnapshots:c.unique,recordedOccurrences:c.unique*c.weight,submittedRows:inputs.length,
  warmups:WARMUP,samples:SAMPLES,medianMs:samples[Math.floor(SAMPLES/2)],p95Ms:samples[Math.ceil(SAMPLES*.95)-1],
  heapBeforeBytes:baseline.heapUsed,heapAfterBatchBytes:after.heapUsed,heapAfterGcBytes:retained.heapUsed,
  processMaxRssKiB:process.resourceUsage().maxRSS,indexDigest:first.indexDigest,queryDigest:checksum};
 assert.ok([report.medianMs,report.p95Ms,report.processMaxRssKiB].every(Number.isFinite));
 return report;
}
if(process.argv[2]==='--case'){
 assert.equal(process.argv.length,5);
 console.log(JSON.stringify(run(cases.find(c=>c.id===process.argv[3]),process.argv[4])));
}else{
 assert.equal(process.argv.length,2);
 const results=[];
 for(const c of cases){
  const pair=[];
  for(const mode of c.paired?['legacy','weighted','prepared']:['weighted','prepared']){
   const child=spawnSync(process.execPath,['--expose-gc',fileURLToPath(import.meta.url),'--case',c.id,mode],
    {encoding:'utf8',timeout:60000,maxBuffer:1024*1024,windowsHide:true});
   assert.ifError(child.error);assert.equal(child.status,0,child.stderr);assert.equal(child.signal,null);
   const result=JSON.parse(child.stdout);
   assert.equal(result.case,c.id);assert.equal(result.mode,mode);pair.push(result);results.push(result);
  }
  for(const candidate of pair.slice(1)){assert.equal(pair[0].indexDigest,candidate.indexDigest);assert.equal(pair[0].queryDigest,candidate.queryDigest);}
 }
 console.log(JSON.stringify({schema:'negresco.fixture-library-benchmark.v2',scope:'synthetic-fixture',platform:process.platform,arch:process.arch,node:process.version,
  measurement:'first-page query only, preconstructed inputs, prepared mode excludes one-time index construction, separate process per case and mode',
  memoryNote:'heap samples are not peak; maxRSS includes Node startup, warmups and fixture setup; not incremental memory',
  realReadsPerformed:false,productionDatabase:false,operationsEnabled:false,results},null,2));
}
