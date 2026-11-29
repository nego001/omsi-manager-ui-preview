// F4.06A.6: bounded parallel synthetic workload batch; workers are not an OS sandbox.
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
const refuse=()=>{throw Error('NEGRESCO_OMSI_PARALLEL_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const sha=v=>createHash('sha256').update(v,'utf8').digest('hex');
const MAX_WIRE=2*1024*1024;
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function exact(v,keys){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}return out;
}
function validate(config){
 const c=exact(config,['scope','jobs','maxWorkers','timeoutMs','maxResultBytes']);
 if(c.scope!=='synthetic-fixture'||!int(c.maxWorkers,1,4)||!int(c.timeoutMs,1,30000)||!int(c.maxResultBytes,1,8*1024*1024)||
  !Array.isArray(c.jobs)||c.jobs.length<1||c.jobs.length>16||Reflect.ownKeys(c.jobs).length!==c.jobs.length+1)refuse();
 c.jobs=Array.from({length:c.jobs.length},(_,i)=>{
  const d=Object.getOwnPropertyDescriptor(c.jobs,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  const j=exact(d.value,['size','operation']);
  if(!['small','medium','large'].includes(j.size)||!['unified-analysis','revision-comparison'].includes(j.operation))refuse();
  return Object.freeze({id:i+1,...j});
 });
 return c;
}
function checkedResult(message,job){
 const m=exact(message,['id','wire','wireSha256','reportDigest']);
 if(m.id!==job.id||typeof m.wire!=='string'||m.wire.length>MAX_WIRE||!hex(m.wireSha256)||!hex(m.reportDigest))refuse();
 const bytes=Buffer.byteLength(m.wire,'utf8');if(bytes>MAX_WIRE||sha(m.wire)!==m.wireSha256)refuse();
 const p=JSON.parse(m.wire),unified=job.operation==='unified-analysis',key=unified?'analysisDigest':'comparisonDigest';
 if(!p||p.schema!==(unified?'negresco.omsi-unified-fixture.v1':'negresco.omsi-revision-fixture.v1')||
  p.scope!=='synthetic-fixture'||p.operationsEnabled!==false||p.realReadsPerformed!==false||p.compatibilityVerified!==false||
  p[key]!==m.reportDigest||JSON.stringify(p)!==m.wire)refuse();
 const {[key]:digest,...body}=p;if(sha(JSON.stringify(body))!==digest)refuse();
 return Object.freeze({...job,reportWire:m.wire,wireSha256:m.wireSha256,reportDigest:digest,reportBytes:bytes});
}
function execute(job,timeoutMs,signal){
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(Error('cancelled'));return;}
  const worker=new Worker(new URL('./omsi-parallel-worker.mjs',import.meta.url),{
   workerData:job,execArgv:[],resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:32,stackSizeMb:4}
  });
  let result=null,failed=false,stopping=false;
  function stop(){
   failed=true;if(stopping)return;stopping=true;
   // Resolve/reject only on exit, including cancellation and deadline termination.
   void worker.terminate().catch(()=>{failed=true;});
  }
  const timer=setTimeout(stop,timeoutMs);
  signal.addEventListener('abort',stop,{once:true});
  worker.on('message',m=>{
   if(failed)return;
   try{if(result!==null)refuse();result=checkedResult(m,job);}catch{stop();}
  });
  worker.on('messageerror',stop);
  worker.on('error',()=>{failed=true;});
  worker.once('exit',code=>{
   clearTimeout(timer);signal.removeEventListener('abort',stop);
   if(failed||signal.aborted||code!==0||result===null)reject(Error('worker-refused'));
   else resolve(result);
  });
 });
}
export function startFixtureParallelBatch(config){
 const c=validate(config),controller=new AbortController();
 let state='running',started=0,completed=0,active=0,peakActive=0,retainedBytes=0,userCancelled=false;
 const results=new Array(c.jobs.length);
 const status=()=>Object.freeze({state,started,completed,active,peakActive,queued:c.jobs.length-started,
  maxWorkers:c.maxWorkers,retainedBytes,operationsEnabled:false,nativeIsolationVerified:false});
 function cancel(){
  if(state!=='running'||controller.signal.aborted)return false;
  userCancelled=true;controller.abort();return true;
 }
 async function lane(){
  while(!controller.signal.aborted&&started<c.jobs.length){
   const index=started++,job=c.jobs[index];active++;peakActive=Math.max(peakActive,active);
   try{
    const value=await execute(job,c.timeoutMs,controller.signal);
    if(controller.signal.aborted||value.reportBytes>c.maxResultBytes-retainedBytes)refuse();
    retainedBytes+=value.reportBytes;results[index]=value;completed++;
   }catch{controller.abort();throw Error('batch-refused');}
   finally{active--;}
  }
 }
 const promise=(async()=>{
  const settled=await Promise.allSettled(Array.from({length:Math.min(c.maxWorkers,c.jobs.length)},()=>lane()));
  if(controller.signal.aborted||settled.some(x=>x.status==='rejected')||completed!==c.jobs.length){
   results.fill(undefined);retainedBytes=0;state=userCancelled?'cancelled':'refused';refuse();
  }
  state='completed';
  const body={schema:'negresco.omsi-parallel-fixture.v1',scope:c.scope,results:Object.freeze(results),
   summary:Object.freeze({jobs:c.jobs.length,completed,peakActive,maxWorkers:c.maxWorkers,reportBytes:retainedBytes,maxResultBytes:c.maxResultBytes}),
   workerIsolationVerified:false,actualHeapBoundVerified:false,sourceAuthenticityVerified:false,performanceImprovementVerified:false,
   realReadsPerformed:false,operationsEnabled:false};
  return Object.freeze({...body,batchDigest:sha(JSON.stringify(body))});
 })();
 return Object.freeze({promise,cancel,status});
}
