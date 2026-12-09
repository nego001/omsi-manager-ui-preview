// A03-L08 — isolated V4 fixture composition, one persisted analysis at a time.
// No real game bytes, external workers, paths, IPC, or production authority.
import {createFixtureSnapshot,MODULES} from './snapshot.mjs';
import {createFixtureBudget} from './budget.mjs';
import {createAdaptiveFixtureQueue,sampleFixtureHost} from './adaptive-resource.mjs';
import {createFixturePersistentCacheLab} from './publication.mjs';
const fail=()=>{throw Error('CORE_V4_FIXTURE_REFUSED');};
const VERSION=/^[1-9][0-9]{0,5}\.[0-9]{1,6}\.[0-9]{1,6}$/;
function record(o,keys){
 if(!o||Object.getPrototypeOf(o)!==Object.prototype||Reflect.ownKeys(o).length!==keys.length)fail();
 const r={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(o,k);
  if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();r[k]=d.value;}return r;
}
const int=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const canonical=s=>({scope:s.scope,sourceDigest:s.sourceDigest,gate:s.gate,observations:s.observations});
const response=(state,snapshot=null,cacheHit=false,cacheDisposition='not-used',modulesExecuted=0)=>
 Object.freeze({state,snapshot,cacheHit,cacheDisposition,modulesExecuted,scope:'synthetic-fixture',productionIntegrated:false,operationsEnabled:false});
export function createIntegratedV4FixtureCore(probe=sampleFixtureHost,clock=Date.now){
 if(typeof probe!=='function'||typeof clock!=='function')fail();
 const p=createFixturePersistentCacheLab(clock);
 try{p.open(4);}catch{p.dispose();fail();}
 let active=null,disposed=false,next=0;
 function status(){
  if(disposed)fail();
  return Object.freeze({...p.status(),queue:p.queueStatus(),cache:p.cacheStatus(),
   active:active!==null,adaptive:active?.queue?.snapshot()??null,productionIntegrated:false,operationsEnabled:false});
 }
 function cancel(){
  if(!active||active.stop)return false;
  if(p.requestCancel(active.id)!=='cancelling')fail();
  active.stop='cancelled';active.budget.cancel();active.queue?.close();return true;
 }
 function refresh(){
  if(!active?.queue||active.stop)fail();
  return active.queue.refresh();
 }
 async function analyze(request){
  if(disposed||active||next>=128)fail();
  const x=record(request,['scope','policyVersion','input','charges','limits','fault']);
  if(x.scope!=='synthetic-fixture'||typeof x.policyVersion!=='string'||!VERSION.test(x.policyVersion)||
   !['none','audio-failure','after-snapshot-insert','after-completion-event'].includes(x.fault))fail();
  const expected=createFixtureSnapshot(x.input),input=canonical(expected),raw=record(x.charges,MODULES),charges={};
  for(const id of MODULES){
   const c=record(raw[id],['bytes','entries','steps','depth']);
   if(!int(c.bytes,2**40)||!int(c.entries,2**40)||!int(c.steps,2**40)||!int(c.depth,128)||
    c.bytes+c.entries+c.steps===0)fail();charges[id]=c;
  }
  const limits=record(x.limits,['bytes','entries','steps','depth','durationMs']);
  const budget=createFixtureBudget({scope:'synthetic-fixture',...limits});
  const job={id:'analysis-'+(++next),budget,queue:null,stop:null,claim:null};active=job;
  let phase='none',timer=null,executed=0;
  try{
   p.enqueue({taskId:job.id,priority:'normal',expectedSnapshotId:expected.snapshotId},x.policyVersion);phase='queued';
   job.claim=p.claimNext();if(job.claim?.taskId!==job.id)fail();phase='running';
   if(expected.status!=='probable'){
    p.cacheInvalidateSource(expected.sourceDigest);p.transition(job.id,'failed');phase='terminal';
    return response(expected.status);
   }
   if(x.fault==='none'){
    const before=p.cacheStatus(),hit=p.cacheLookup(x.policyVersion,input),after=p.cacheStatus();
    if(before.state==='active'&&after.reason==='conflict'){
     p.transition(job.id,'failed');phase='terminal';return response('conflict');
    }
    if(hit){
     const stored=p.complete(job.id,input);phase='terminal';
     if(stored.snapshotId!==hit.snapshotId)fail();
     // A hit gets its own publication binding but does not re-seed the TTL.
     return response('completed',stored,true,'hit');
    }
   }
   const q=createAdaptiveFixtureQueue({scope:x.scope,maxParallelism:4,maxMemoryMiB:256,
    reserveCpuSlots:1,reserveMemoryMiB:128,workUnits:7,maxJobs:7},probe);
   job.queue=q;
   // Paused queues cannot wait forever. Timer is a cooperative deadline,
   // not hard OS termination; retain active ownership until promises settle.
   timer=setTimeout(()=>{if(!job.stop){job.stop='deadline';q.close();}},limits.durationMs);
   const results=new Map();
   const pending=expected.observations.map(row=>q.enqueue({
    id:row.moduleId,priority:row.moduleId==='structure'?'high':'normal',memoryUnits:64,workUnits:1
   },({signal})=>{
    const handle=budget.openModule(row.moduleId);
    try{
     if(signal.aborted||job.stop)fail();
     executed++;handle.consume(charges[row.moduleId]);
     if(x.fault==='audio-failure'&&row.moduleId==='audio')fail();
     handle.checkpoint();results.set(row.moduleId,row);
    }finally{handle.close();}
   }));
   const outcomes=await Promise.all(pending);
   if(job.stop==='cancelled'){
    p.confirmCancellation(job.claim);phase='terminal';return response('cancelled',null,false,'not-used',executed);
   }
   const meter=budget.snapshot();
   if(job.stop==='deadline'||meter.state!=='active'||outcomes.some(r=>r.state!=='completed')||results.size!==MODULES.length){
    p.cacheInvalidateSource(expected.sourceDigest);p.transition(job.id,'failed');phase='terminal';
    return response(job.stop==='deadline'||['exhausted','expired'].includes(meter.state)?'budget-refused':'failed',null,false,'not-used',executed);
   }
   const finished={...input,observations:MODULES.map(id=>results.get(id))};
   if(createFixtureSnapshot(finished).snapshotId!==expected.snapshotId)fail();
   const stored=p.complete(job.id,finished,x.fault==='audio-failure'?'none':x.fault);phase='terminal';
   // Cache is optional after commit. Never misreport a committed task as failed.
   let cacheDisposition;try{cacheDisposition=p.cachePublish(job.id);}catch{cacheDisposition='unavailable';}
   return response('completed',stored,false,cacheDisposition,executed);
  }catch{
   if(phase==='terminal')throw Error('CORE_V4_FIXTURE_TERMINAL_INCONSISTENT');
   try{p.cacheInvalidateSource(expected.sourceDigest);}catch{}
   if(phase==='running'){
    if(job.stop==='cancelled')p.confirmCancellation(job.claim);else p.transition(job.id,'failed');
   }else if(phase==='queued')p.transition(job.id,'cancelled');
   return response(job.stop==='cancelled'?'cancelled':'failed',null,false,'not-used',executed);
  }finally{
   clearTimeout(timer);job.queue?.close();budget.close();active=null;
  }
 }
 function reopen(){if(disposed||active)fail();p.close();return p.open(4);}
 function dispose(){if(active)fail();if(disposed)return false;p.dispose();disposed=true;return true;}
 return Object.freeze({analyze,cancel,refresh,reopen,status,dispose});
}
