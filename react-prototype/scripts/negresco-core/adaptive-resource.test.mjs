import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleFixtureHost,deriveFixtureDispatchLimits as derive,createAdaptiveFixtureQueue as make} from './adaptive-resource.mjs';
const MiB=1024*1024;
const options={scope:'synthetic-fixture',maxParallelism:4,maxMemoryMiB:256,reserveCpuSlots:1,reserveMemoryMiB:128,workUnits:32,maxJobs:16};
const sample=(cpuSlots=8,free=512)=>({cpuSlots,freeBytes:free*MiB,totalBytes:1024*MiB});
const spec=(id,priority='normal',memoryUnits=64)=>({id,priority,memoryUnits,workUnits:1});
const turn=()=>new Promise(r=>setImmediate(r));
function gate(){let release;const promise=new Promise(r=>{release=r});return {promise,release};}
test('actual host sample is structurally valid and bounded by configured maxima',()=>{
 const x=sampleFixtureHost(),d=derive(options,x);
 assert.ok(x.cpuSlots>=1&&x.freeBytes>=0&&x.freeBytes<=x.totalBytes);
 assert.ok(d.parallelism>=0&&d.parallelism<=4&&d.memoryMiB>=0&&d.memoryMiB<=256);
 assert.equal(d.osResourceLimitsEnforced,false);
 console.log('NEGRESCO_ADAPTIVE_HOST',JSON.stringify({sampleValid:true,parallelism:d.parallelism,memoryMiB:d.memoryMiB,osResourceLimitsEnforced:false}));
});
test('CPU capacity and memory reserve yield separate conservative ceilings',()=>{
 assert.equal(derive(options,sample(3,160)).parallelism,2);
 assert.equal(derive(options,sample(3,160)).memoryMiB,32);
 assert.equal(derive(options,sample(1,512)).paused,true);
 assert.deepEqual(derive(options,sample(8,128)).reasons,['memory-reserve']);
 assert.deepEqual(derive(options,sample(1,0)).reasons,['cpu-reserve','memory-reserve']);
});
test('invalid sample or options refuse, accessors never execute',()=>{
 for(const bad of [sample(0),sample(8,1025),{...sample(),freeBytes:NaN},null])
  assert.throws(()=>derive(options,bad),/REFUSED/);
 assert.throws(()=>derive({...options,maxParallelism:9},sample()),/REFUSED/);
 let invoked=false;const x=sample();Object.defineProperty(x,'freeBytes',{enumerable:true,get(){invoked=true;return 512*MiB;}});
 assert.throws(()=>derive(options,x),/REFUSED/);assert.equal(invoked,false);
});
test('low memory pauses new tasks and explicit fresh sample resumes them',async t=>{
 let x=sample(8,128),ran=false;const q=make(options,()=>x);t.after(()=>q.close());
 const pending=q.enqueue(spec('one'),()=>{ran=true;});await turn();
 assert.equal(ran,false);assert.equal(q.snapshot().queue.queued,1);
 x=sample();q.refresh();assert.equal((await pending).state,'completed');assert.equal(ran,true);
});
test('shrinking capacity does not release active reservations or bypass priority',async t=>{
 let x=sample(3,512);const q=make(options,()=>x),g=gate(),order=[];t.after(()=>{g.release();q.close();});
 const a=q.enqueue(spec('first'),async()=>{order.push('first');await g.promise;});
 await turn();x=sample(1,128);q.refresh();
 const b=q.enqueue(spec('low','low'),()=>order.push('low'));
 const c=q.enqueue(spec('high','high',128),()=>order.push('high'));
 await turn();assert.deepEqual(order,['first']);assert.equal(q.snapshot().queue.memoryReserved,64);
 g.release();await a;await turn();assert.deepEqual(order,['first']);
 x=sample(2,192);q.refresh();await turn();assert.deepEqual(order,['first']);
 x=sample(2,512);q.refresh();await Promise.all([b,c]);assert.deepEqual(order,['first','high','low']);
});
test('cancelled running promise retains reservation under changed limits until settlement',async t=>{
 let x=sample(2,512);const q=make(options,()=>x),g=gate();t.after(()=>{g.release();q.close();});
 let signal,second=false;const a=q.enqueue(spec('a'),async ctx=>{signal=ctx.signal;await g.promise;});
 const b=q.enqueue(spec('b'),()=>{second=true;});await turn();
 assert.equal(q.cancel('a'),true);assert.equal(signal.aborted,true);
 x=sample(1,512);q.refresh();await turn();assert.equal(q.snapshot().queue.active,1);
 g.release();assert.equal((await a).state,'cancelled');await turn();assert.equal(second,false);
 x=sample(2,512);q.refresh();assert.equal((await b).state,'completed');
});
test('probe failure pauses instead of retaining stale permissive limits',async t=>{
 let valid=true;const q=make(options,()=>{if(!valid)throw Error('private');return sample();});t.after(()=>q.close());
 valid=false;let ran=false;const pending=q.enqueue(spec('one'),()=>{ran=true;});await turn();
 assert.equal(ran,false);assert.deepEqual(q.snapshot().limits.reasons,['sample-invalid']);
 assert.equal(JSON.stringify(q.snapshot()).includes('private'),false);
 valid=true;q.refresh();assert.equal((await pending).state,'completed');
});
test('paused close cancels queued work, never launches it',async()=>{
 const q=make(options,()=>sample(1,0));const pending=q.enqueue(spec('one'),()=>{throw Error('must not run');});
 assert.equal(q.close(),true);assert.equal((await pending).state,'cancelled');assert.throws(()=>q.refresh(),/REFUSED/);
});
