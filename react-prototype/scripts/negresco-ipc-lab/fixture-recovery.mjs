// F4.04A.7: offline circuit breaker. No implicit retries, transport or native authority.
import {createQueuedFixtureRegistry} from './fixture-queue.mjs';
export const MAX_FAILURE_THRESHOLD=16;
export const MAX_COOLDOWN_TICKS=60000;
export const MAX_TRIPS=8;
const refuse=()=>{throw Error('NEGRESCO_IPC_RECOVERY_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
export function createRecoverableFixtureRegistry(registryOptions,ratePolicy,queuePolicy,recoveryPolicy){
 const p=exact(recoveryPolicy,['failureThreshold','cooldownTicks','maxTrips']);
 if(!int(p.failureThreshold,1,MAX_FAILURE_THRESHOLD)||!int(p.cooldownTicks,1,MAX_COOLDOWN_TICKS)||!int(p.maxTrips,1,MAX_TRIPS))refuse();
 const queue=createQueuedFixtureRegistry(registryOptions,ratePolicy,queuePolicy);
 const circuits=new Map(),tickets=new Map();
 let purged=0,completed=0,refused=0;
 function clearTickets(id,tick,cancel){
  for(const [ticket,owner] of tickets)if(owner===id){
   if(cancel&&queue.cancel(ticket,tick))purged++;
   tickets.delete(ticket);
  }
 }
 function reconcile(){
  for(const [id,c] of circuits){
   const s=queue.sessionStatus(id);
   if(s.state!=='open'){c.state='terminal';c.retryAt=null;clearTickets(id,0,false);}
  }
 }
 function sync(tick){try{queue.advance(tick);}finally{reconcile();}}
 function circuit(id){if(!idOk(id)||!circuits.has(id))refuse();return circuits.get(id);}
 function sessionStatus(id){
  const c=circuit(id);
  return Object.freeze({...queue.sessionStatus(id),circuit:Object.freeze({...c})});
 }
 function status(){
  return Object.freeze({...queue.status(),recovery:Object.freeze({completed,refused,purged,trackedTickets:tickets.size,policy:Object.freeze({...p})})});
 }
 function open(tick){
  sync(tick);
  const h=queue.open(tick),id=h.sessionId;
  circuits.set(id,{state:'closed',failures:0,trips:0,retryAt:null});
  return Object.freeze({sessionId:id,prepare:h.prepare,status:()=>sessionStatus(id)});
 }
 function enqueue(input,tick){
  sync(tick);
  const q=exact(input,['sessionId','frame','priority']),c=circuit(q.sessionId);
  // Explicit probe only, never reconstruct or automatically replay a request.
  if(c.state==='terminal'||(c.state==='open'&&tick<c.retryAt)||c.state==='half-open')refuse();
  const receipt=queue.enqueue(q,tick);
  tickets.set(receipt.ticket,q.sessionId);
  if(c.state==='open'){c.state='half-open';c.retryAt=null;}
  return receipt;
 }
 function trip(id,c,tick){
  c.trips++;clearTickets(id,tick,true);
  if(c.trips>=p.maxTrips||tick>Number.MAX_SAFE_INTEGER-p.cooldownTicks){
   queue.revoke(id,tick);c.state='terminal';c.retryAt=null;
  }else{c.state='open';c.retryAt=tick+p.cooldownTicks;}
 }
 function drainOne(tick){
  sync(tick);
  let result;
  try{result=queue.drainOne(tick);}
  catch(error){queue.close();reconcile();throw error;}
  if(!result){reconcile();return null;}
  tickets.delete(result.ticket);
  const c=circuit(result.sessionId);
  if(result.state==='completed'){
   completed++;c.failures=0;c.state='closed';c.retryAt=null;
  }else{
   refused++;c.failures++;
   // Generic refusal is not proof of malicious behavior; never retry automatically.
   if(queue.sessionStatus(result.sessionId).state==='open'&&(c.state==='half-open'||c.failures>=p.failureThreshold))trip(result.sessionId,c,tick);
  }
  reconcile();
  return Object.freeze({...result,retryAutomatically:false,circuitState:c.state});
 }
 function cancel(ticket,tick){
  sync(tick);
  const owner=tickets.get(ticket),ok=queue.cancel(ticket,tick);
  if(ok){
   tickets.delete(ticket);
   const c=circuit(owner);
   if(c.state==='half-open'){
    // A cancelled probe is not a successful recovery. Restore cooldown without counting a new trip.
    if(tick>Number.MAX_SAFE_INTEGER-p.cooldownTicks){queue.revoke(owner,tick);reconcile();}
    else{c.state='open';c.retryAt=tick+p.cooldownTicks;}
   }
  }
  return ok;
 }
 function revoke(id,tick){sync(tick);const ok=queue.revoke(id,tick);reconcile();return ok;}
 function advance(tick){sync(tick);return status();}
 function close(){const ok=queue.close();reconcile();return ok;}
 return Object.freeze({open,enqueue,drainOne,cancel,revoke,advance,close,status,sessionStatus});
}
