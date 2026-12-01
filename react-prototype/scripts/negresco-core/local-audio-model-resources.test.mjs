import test from 'node:test';import assert from 'node:assert/strict';
import {platform} from 'node:os';
import {parseLinuxProcessStat,readLinuxProcess,sampleResources,summarizeResourceSamples,observeResourceRun} from '../audio-local-model-resources.mjs';
import {parseResourceLabArgs,runResourceLab} from '../audio-local-model-resource-lab.mjs';
const digest='a'.repeat(64);
function row(at,total,idle,extra={}){return {atMs:at,cores:[{total,idle}],systemFreeBytes:900-at,systemTotalBytes:1000,clientRssBytes:10+at,clientCpuUs:at*3,processes:[],...extra};}
test('AI07.03C.1 weighted CPU and sampled RSS are scoped and independently reproducible',()=>{
 const r=summarizeResourceSamples([row(0,100,60),row(10,200,100),row(20,500,250)]);
 assert.equal(r.systemCpuBusyPercent,52.5);assert.equal(r.minimumSampledSystemFreeBytes,880);assert.equal(r.peakSampledClientRssBytes,30);assert.equal(r.clientCpuUsDelta,60);assert.equal(r.maxSampleGapMs,10);assert.equal(r.resourceLimitsEnforced,false);
 const s=summarizeResourceSamples([row(0,100,60),row(10,50,20)]);assert.equal(s.systemCpuBusyPercent,null);assert.equal(s.systemIntervalsComplete,false);
});
test('AI07.03C.1 process stat parser handles embedded parentheses and rejects malformed ticks',()=>{
 const f=Array(20).fill('0');f[0]='S';f[11]='8';f[12]='7';f[19]='321';
 assert.deepEqual(parseLinuxProcessStat('123 (some ) name) '+f.join(' '),123),{startTicks:321,cpuTicks:15});
 f[19]='-1';assert.throws(()=>parseLinuxProcessStat('123 (bad) '+f.join(' '),123),/REFUSED/);
});
test('AI07.03C.1 selected process identity gaps and PID reuse do not merge RSS or CPU',()=>{
 const p={pid:123,startTicks:9,cpuTicks:5,rssBytes:100};
 const a=row(0,100,60,{processes:[p]}),b=row(10,200,100,{processes:[{...p,cpuTicks:12,rssBytes:200}]});
 const s=summarizeResourceSamples([a,b],[123]);assert.deepEqual(s.selectedLinuxProcesses,[{pid:123,complete:true,peakSampledRssBytes:200,cpuTicksDelta:7,descendantsIncluded:false}]);
 for(const x of [null,{...p,startTicks:10},{...p,cpuTicks:1}]){const r=summarizeResourceSamples([a,{...b,processes:[x]}],[123]);assert.equal(r.selectedLinuxProcesses[0].complete,false);assert.equal(r.selectedLinuxProcesses[0].peakSampledRssBytes,null);assert.equal(r.selectedLinuxProcesses[0].cpuTicksDelta,null);}
});
test('AI07.03C.1 actual OS samples and optional Linux self observation remain non-attesting',async()=>{
 const pids=platform()==='linux'?[process.pid]:[];
 if(pids.length){const p=readLinuxProcess(process.pid);assert.equal(p.pid,process.pid);assert.ok(p.rssBytes>0);}
 const r=await observeResourceRun(async()=>{await new Promise(ok=>setTimeout(ok,300));return 7;},{pids,intervalMs:250});
 assert.equal(r.result,7);assert.ok(r.resources.sampleCount>=2);assert.ok(r.resources.peakSampledClientRssBytes>0);assert.equal(r.resources.physicalDeviceQualified,false);assert.equal(r.resources.daemonProcessTreeMeasured,false);
 if(pids.length)assert.equal(r.resources.selectedLinuxProcesses[0].complete,true);
});
test('AI07.03C.1 explicit CLI options and incomplete evaluation preserve honest metrics',async()=>{
 const args=['--evaluate','--digest',digest,'--approve-local-daemon'];assert.deepEqual(parseResourceLabArgs(args).pids,[]);
 for(const invalid of [args.slice(0,3),[...args,'--observe-pid','0'],[...args,'--observe-pid','1','--observe-pid','1'],[...args,'--shell','x']])assert.throws(()=>parseResourceLabArgs(invalid),/REFUSED/);
 const r=await runResourceLab(parseResourceLabArgs(args),{transport:async()=>({models:[]})});assert.equal(r.evaluation.complete,false);assert.equal(r.evaluation.completed,0);assert.equal(r.modelInferenceVerified,false);assert.ok(r.resources.sampleCount>=2);
 const c=new AbortController();c.abort();await assert.rejects(observeResourceRun(()=>assert.fail('started'),{signal:c.signal}),/REFUSED/);
});
