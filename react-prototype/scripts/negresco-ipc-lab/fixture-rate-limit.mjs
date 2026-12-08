// F4.04A.5: offline ingress budget, no real transport or OS resource enforcement.
import {createFixtureSessionRegistry} from './fixture-registry.mjs';
import {MAX_AUTH_WIRE_BYTES} from './fixture-auth.mjs';
export const MAX_WINDOW_TICKS=60000;
export const MAX_WINDOW_ATTEMPTS=4096;
export const MAX_WINDOW_BYTES=16*1024*1024;
const refuse=()=>{throw Error('NEGRESCO_IPC_RATE_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
const fresh=()=>({attempts:0,bytes:0});
export function createRateLimitedFixtureRegistry(registryOptions,policy){
 const p=exact(policy,['windowTicks','globalAttempts','globalBytes','sessionAttempts','sessionBytes']);
 if(!int(p.windowTicks,1,MAX_WINDOW_TICKS)||!int(p.globalAttempts,1,MAX_WINDOW_ATTEMPTS)||
 !int(p.globalBytes,1,MAX_WINDOW_BYTES)||!int(p.sessionAttempts,1,p.globalAttempts)||!int(p.sessionBytes,1,p.globalBytes))refuse();
 const registry=createFixtureSessionRegistry(registryOptions);
 const origin=registry.status().lastTick;
 let window=0,global=fresh();
 const sessions=new Map();
 function sync(tick){
  // Trusted fixture time only. The underlying bounded registry seals on rollback.
  registry.advance(tick);
  const next=Math.floor((tick-origin)/p.windowTicks);
  if(next!==window){window=next;global=fresh();for(const id of sessions.keys())sessions.set(id,fresh());}
 }
 function debit(bucket,attemptLimit,byteLimit,cost){
  if(bucket.attempts>=attemptLimit)return false;
  bucket.attempts++;
  if(cost>byteLimit-bucket.bytes)return false;
  bucket.bytes+=cost;
  return true;
 }
 function status(){
  return Object.freeze({...registry.status(),window,global:Object.freeze({...global}),policy:Object.freeze({...p})});
 }
 function sessionStatus(id){
  const base=registry.sessionStatus(id);
  const bucket=sessions.get(id);
  if(!bucket)refuse();
  return Object.freeze({...base,window,budget:Object.freeze({...bucket})});
 }
 function open(tick){
  sync(tick);
  const handle=registry.open(tick),id=handle.sessionId;
  sessions.set(id,fresh());
  return Object.freeze({sessionId:id,prepare:handle.prepare,status:()=>sessionStatus(id)});
 }
 function exchange(id,frame,tick){
  sync(tick);
  // A valid ASCII frame's code-unit count equals its byte count.
  // Invalid types cost one unit; oversized strings are capped before scanning.
  const cost=typeof frame==='string'?Math.max(1,Math.min(frame.length,MAX_AUTH_WIRE_BYTES+1)):1;
  if(!debit(global,p.globalAttempts,p.globalBytes,cost))refuse();
  const bucket=idOk(id)?sessions.get(id):undefined;
  if(!bucket)refuse();
  if(!debit(bucket,p.sessionAttempts,p.sessionBytes,cost))refuse();
  if(registry.sessionStatus(id).state!=='open')refuse();
  if(typeof frame!=='string'||frame.length===0||frame.length>MAX_AUTH_WIRE_BYTES||/[^\x20-\x7e]/.test(frame))refuse();
  // Invalid authentication, parsing, sequence or replay consumes the admission budget.
  return registry.exchange(id,frame,tick);
 }
 function revoke(id,tick){sync(tick);return registry.revoke(id,tick);}
 function advance(tick){sync(tick);return status();}
 function close(){return registry.close();}
 return Object.freeze({open,exchange,revoke,advance,close,status,sessionStatus});
}
