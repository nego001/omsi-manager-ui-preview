// Isolated child processes measure actual production comparison kernels.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {cpus,totalmem} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildLocalComparison} from '../src/local-comparison-workspace.mjs';
import {BENCHMARK_CASES,createComparisonFixture} from './sound-comparison-fixture.mjs';
const sha=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
const delay=()=>new Promise(resolve=>setTimeout(resolve,0));
async function measure(spec,unresolved){
 const input=createComparisonFixture(spec.seconds,spec.layers,{unresolved}),buffers=[input.wav,input.session,input.cfg],before=buffers.map(sha);
 const initial=process.memoryUsage(),cpuStart=process.cpuUsage(),started=performance.now();
 let last=started,peakSampleRss=initial.rss;const spans=[];
 const result=await buildLocalComparison(input,{yieldControl:async()=>{const now=performance.now();spans.push(now-last);peakSampleRss=Math.max(peakSampleRss,process.memoryUsage().rss);await delay();last=performance.now();}});
 spans.push(performance.now()-last);const elapsedMs=performance.now()-started,cpu=process.cpuUsage(cpuStart),after=process.memoryUsage();
 const maxRssKiB=process.resourceUsage().maxRSS;
 assert.equal(result.windowsTotal,spec.seconds*4);assert.equal(result.declaredBusMatched,spec.seconds*4);assert.equal(result.layers.length,spec.layers);
 assert.equal(result.windows.reduce((n,w)=>n+w.declared.length,0),spec.seconds*4*spec.layers);
 assert.equal(result.sourceModified,false);assert.equal(result.perLayerAudioMeasured,false);assert.equal(result.diagnostics.automaticEdits,false);
 assert.equal(spans.length, spec.seconds+1);
 if(unresolved)assert.equal(result.diagnostics.findings.filter(f=>f.code==='UNRESOLVED_LAYER').length,spec.layers);
 assert.deepEqual(buffers.map(sha),before);
 const reportBytes=Buffer.byteLength(JSON.stringify(result));assert.ok(reportBytes<=32*1024*1024,'Serialized fixture report exceeds 32 MiB review budget');
 return {case:spec.name,unresolved,seconds:spec.seconds,layers:spec.layers,inputBytes:buffers.reduce((n,b)=>n+b.byteLength,0),windows:result.windowsTotal,declaredRows:spec.seconds*4*spec.layers,reportBytes,elapsedMs,cpuUserMs:cpu.user/1000,cpuSystemMs:cpu.system/1000,memoryBefore:initial,memoryAfter:after,sampledPeakRssBytes:Math.max(peakSampleRss,after.rss),processMaxRssKiB:maxRssKiB,cooperativeYields:spans.length-1,maxObservedSpanMs:Math.max(...spans),sourceUnchanged:true};
}
const args=process.argv.slice(2);
if(args[0]==='--child'){
 const spec=BENCHMARK_CASES.find(x=>x.name===args[1]);assert.ok(spec);assert.ok(['resolved','unresolved'].includes(args[2]));console.log(JSON.stringify(await measure(spec,args[2]==='unresolved')));
}else{
 assert.equal(args.length,0);const results=[];
 for(const [spec,mode] of [...BENCHMARK_CASES.map(s=>[s,'resolved']),[BENCHMARK_CASES[2],'unresolved']]){
  const child=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--child',spec.name,mode],{encoding:'utf8',timeout:120000,maxBuffer:1024*1024,windowsHide:true});
  if(child.error||child.status!==0)throw Error('BENCHMARK_CHILD_FAILED '+spec.name+' '+mode+' '+String(child.stderr??'').slice(0,1200));
  results.push(JSON.parse(child.stdout));
 }
 console.log(JSON.stringify({schemaVersion:1,scope:'generated-comparison-stress-fixtures',platform:process.platform,arch:process.arch,node:process.version,cpu:cpus()[0]?.model??'unknown',logicalCpus:cpus().length,totalMemoryBytes:totalmem(),results,uiResponsivenessMeasured:false,physicalPlaybackVerified:false,simulatorVerified:false,limitations:['max span includes initial/final work and asynchronous hash; not exact main-thread blocking','RSS is process-wide, high-water includes fixture allocation; sampled RSS is not a precise incremental peak','single sample per isolated process; not hardware-independent performance guarantee']},null,2));
}
