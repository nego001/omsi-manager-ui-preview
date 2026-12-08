// A03-L06: sampled host headroom, advisory dispatch limits only.
import {availableParallelism,freemem,totalmem} from 'node:os';
import {createFixtureQueue} from './queue.mjs';
const MiB=1024*1024;
const fail=()=>{throw Error('CORE_FIXTURE_ADAPTIVE_REFUSED');};
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
function record(o,keys){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Reflect.ownKeys(o).length!==keys.length)fail();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(o,k);
  if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();r[k]=d.value;}
 return r;
}
function settings(input){
 const o=record(input,['scope','maxParallelism','maxMemoryMiB','reserveCpuSlots','reserveMemoryMiB','workUnits','maxJobs']);
 if(o.scope!=='synthetic-fixture'||!int(o.maxParallelism,1,8)||!int(o.maxMemoryMiB,1,65536)||
 !int(o.reserveCpuSlots,0,64)||!int(o.reserveMemoryMiB,0,1048576)||
 !int(o.workUnits,1,1000000)||!int(o.maxJobs,1,256))fail();
 return o;
}
export function sampleFixtureHost(){
 return Object.freeze({cpuSlots:availableParallelism(),freeBytes:Math.floor(freemem()),totalBytes:Math.floor(totalmem())});
}
function derive(o,input){
 const x=record(input,['cpuSlots','freeBytes','totalBytes']);
 if(!int(x.cpuSlots,1,1048576)||!int(x.totalBytes,1,Number.MAX_SAFE_INTEGER)||
 !int(x.freeBytes,0,x.totalBytes))fail();
 // No guarantee that this OS-wide sample reflects cgroups or future demand.
 const parallelism=Math.min(o.maxParallelism,Math.max(0,x.cpuSlots-o.reserveCpuSlots));
 const memoryMiB=Math.min(o.maxMemoryMiB,Math.max(0,Math.floor(x.freeBytes/MiB)-o.reserveMemoryMiB));
 const reasons=[];
 if(!parallelism)reasons.push('cpu-reserve');
 if(!memoryMiB)reasons.push('memory-reserve');
 return Object.freeze({parallelism,memoryMiB,paused:!parallelism||!memoryMiB,
  reasons:Object.freeze(reasons),sample:Object.freeze(x),osResourceLimitsEnforced:false});
}
export function deriveFixtureDispatchLimits(options,sample){return derive(settings(options),sample);}
export function createAdaptiveFixtureQueue(options,probe=sampleFixtureHost){
 const o=settings(options);if(typeof probe!=='function')fail();
 const q=createFixtureQueue({scope:o.scope,parallelism:o.maxParallelism,memoryUnits:o.maxMemoryMiB,
  workUnits:o.workUnits,maxJobs:o.maxJobs});
 let last=null,refreshCount=0,closed=false;
 function refresh(){
  if(closed)fail();
  try{last=derive(o,probe());}catch{
   last=Object.freeze({parallelism:0,memoryMiB:0,paused:true,reasons:Object.freeze(['sample-invalid']),sample:null,osResourceLimitsEnforced:false});
  }
  refreshCount++;
  q.setDispatchLimits(last.parallelism,last.memoryMiB);
  return last;
 }
 refresh();
 function enqueue(spec,worker){
  if(closed)fail();
  // Sample before admission; a lower limit may leave a task pending.
  // Existing reservations are retained until the real promise settles.
  refresh();return q.enqueue(spec,worker);
 }
 function snapshot(){
  return Object.freeze({scope:o.scope,limits:last,refreshCount,queue:q.snapshot(),
   memoryUnitsMeaning:'estimated-MiB',automaticPeriodicSampling:false,
   actualCpuUtilizationMeasured:false,osResourceLimitsEnforced:false,
   productionIntegrated:false,operationsEnabled:false});
 }
 return Object.freeze({enqueue,refresh,snapshot,cancel:id=>q.cancel(id),
  close(){if(closed)return false;closed=true;return q.close();}});
}
