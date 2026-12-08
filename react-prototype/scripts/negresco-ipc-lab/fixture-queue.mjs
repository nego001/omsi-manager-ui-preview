// F4.04A.6: bounded manually drained offline queue. No transport or worker threads.
import {createRateLimitedFixtureRegistry} from './fixture-rate-limit.mjs';
import {MAX_AUTH_WIRE_BYTES} from './fixture-auth.mjs';
export const MAX_PENDING=128;
export const MAX_PENDING_BYTES=MAX_PENDING*MAX_AUTH_WIRE_BYTES;
export const MAX_TICKETS=8192;
const refuse=()=>{throw Error('NEGRESCO_IPC_QUEUE_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
export function createQueuedFixtureRegistry(registryOptions,ratePolicy,queuePolicy){
 const p=exact(queuePolicy,['maxPending','maxPendingBytes','maxPerSession','maxTickets']);
 if(!int(p.maxPending,1,MAX_PENDING)||!int(p.maxPendingBytes,1,MAX_PENDING_BYTES)||
 !int(p.maxPerSession,1,p.maxPending)||!int(p.maxTickets,p.maxPending,MAX_TICKETS))refuse();
 const registry=createRateLimitedFixtureRegistry(registryOptions,ratePolicy);
 const queues=new Map();
 let pending=0,bytes=0,issued=0,dispatched=0,cancelled=0,discarded=0,highStreak=0;
 function removeHead(id){
  const q=queues.get(id),job=q.shift();
  pending--;bytes-=job.frame.length;
  queues.delete(id);
  if(q.length)queues.set(id,q); // rotate session on dispatch
  return job;
 }
 function purge(id){
  const q=queues.get(id);if(!q)return;
  for(const job of q){pending--;bytes-=job.frame.length;discarded++;}
  queues.delete(id);
 }
 function sync(tick){
  try{registry.advance(tick);}
  finally{
   for(const id of queues.keys()){
    if(registry.status().state!=='open'||registry.sessionStatus(id).state!=='open')purge(id);
   }
  }
 }
 function status(){
  return Object.freeze({...registry.status(),queue:Object.freeze({pending,bytes,issued,dispatched,cancelled,discarded,highStreak,policy:Object.freeze({...p})})});
 }
 function open(tick){sync(tick);return registry.open(tick);}
 function enqueue(input,tick){
  sync(tick);
  const {sessionId,frame,priority}=exact(input,['sessionId','frame','priority']);
  if(!idOk(sessionId)||!['normal','high'].includes(priority)||typeof frame!=='string'||!frame.length||
   frame.length>MAX_AUTH_WIRE_BYTES||/[^\x20-\x7e]/.test(frame))refuse();
  if(registry.sessionStatus(sessionId).state!=='open')refuse();
  const q=queues.get(sessionId)||[];
  if(pending>=p.maxPending||bytes+frame.length>p.maxPendingBytes||q.length>=p.maxPerSession||issued>=p.maxTickets)refuse();
  const ticket=++issued;
  q.push({ticket,frame,priority});queues.set(sessionId,q);pending++;bytes+=frame.length;
  return Object.freeze({ticket,sessionId,state:'queued',operationsEnabled:false});
 }
 function drainOne(tick){
  sync(tick);
  if(!pending)return null;
  let high,normal;
  for(const [id,q] of queues){if(q[0].priority==='high'){high??=id;}else{normal??=id;}}
  // At most two consecutive high dispatches while a normal head is available.
  const id=high&&(!normal||highStreak<2)?high:normal;
  const job=removeHead(id);dispatched++;
  highStreak=job.priority==='high'?Math.min(2,highStreak+1):0;
  let state='refused',response=null;
  try{response=registry.exchange(id,job.frame,tick);state='completed';}
  catch(error){
   if(!(error instanceof Error)||!/^NEGRESCO_IPC_(RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED$/.test(error.message)){
    registry.close();for(const key of queues.keys())purge(key);throw error;
   }
  }finally{if(registry.sessionStatus(id).state!=='open')purge(id);}
  return Object.freeze({ticket:job.ticket,sessionId:id,state,response,operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false});
 }
 function cancel(ticket,tick){
  sync(tick);
  if(!int(ticket,1,MAX_TICKETS))refuse();
  for(const [id,q] of queues){
   const index=q.findIndex(job=>job.ticket===ticket);
   if(index<0)continue;
   const [job]=q.splice(index,1);pending--;bytes-=job.frame.length;cancelled++;
   if(!q.length)queues.delete(id);
   return true;
  }
  return false;
 }
 function revoke(id,tick){sync(tick);const result=registry.revoke(id,tick);purge(id);return result;}
 function advance(tick){sync(tick);return status();}
 function close(){const result=registry.close();for(const id of queues.keys())purge(id);return result;}
 return Object.freeze({open,enqueue,drainOne,cancel,revoke,advance,close,status,sessionStatus:registry.sessionStatus});
}
