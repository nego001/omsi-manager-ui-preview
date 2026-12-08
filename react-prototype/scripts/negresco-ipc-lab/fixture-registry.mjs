// F4.04A.4: bounded in-process fixture registry. Never expose through real IPC.
import {randomBytes} from 'node:crypto';
import {createFixtureAuthenticator,createAuthenticatedFixtureSession,verifyAuthenticatedFixtureResponse} from './fixture-auth.mjs';
import {MAX_SESSION_MESSAGES,MAX_SESSION_TTL_TICKS} from './fixture-session.mjs';
export const MAX_ACTIVE_SESSIONS=16;
export const MAX_ISSUED_SESSIONS=256;
const refuse=()=>{throw Error('NEGRESCO_IPC_REGISTRY_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
export function createFixtureSessionRegistry(options){
 const o=exact(options,['scope','openedAt','ttlTicks','maxMessages','maxActive','maxIssued']);
 if(o.scope!=='synthetic-fixture'||!int(o.openedAt,0,Number.MAX_SAFE_INTEGER-MAX_SESSION_TTL_TICKS)||
 !int(o.ttlTicks,1,MAX_SESSION_TTL_TICKS)||!int(o.maxMessages,1,MAX_SESSION_MESSAGES)||
 !int(o.maxActive,1,MAX_ACTIVE_SESSIONS)||!int(o.maxIssued,o.maxActive,MAX_ISSUED_SESSIONS))refuse();
 let state='open',lastTick=o.openedAt;
 const active=new Map(),retired=new Map();
 function retire(id,reason){
  const e=active.get(id);if(!e)return;
  e.server.close();e.client.close();
  const s=e.server.status();
  retired.set(id,Object.freeze({...s,state:reason,clientAuthenticationClosed:true}));
  active.delete(id);
 }
 function stop(reason){
  state=reason;
  for(const id of active.keys())retire(id,reason);
 }
 function status(){
  return Object.freeze({scope:o.scope,state,lastTick,active:active.size,retired:retired.size,issued:active.size+retired.size,
   maxActive:o.maxActive,maxIssued:o.maxIssued,operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false});
 }
 function tickTo(tick){
  if(state!=='open')refuse();
  if(!int(tick,lastTick,Number.MAX_SAFE_INTEGER)){stop('clock-refused');refuse();}
  lastTick=tick;
  for(const [id,e] of active){
   try{e.server.advance(tick);}
   catch(error){
    const reason=e.server.status().state;
    if(reason==='open'){stop('internal-refused');throw error;}
    retire(id,reason);
   }
  }
 }
 function sessionStatus(id){
  if(!idOk(id))refuse();
  const e=active.get(id);
  if(e)return Object.freeze({...e.server.status(),clientAuthenticationClosed:e.client.status().closed});
  if(retired.has(id))return retired.get(id);
  refuse();
 }
 function open(tick){
  tickTo(tick);
  if(active.size>=o.maxActive||active.size+retired.size>=o.maxIssued||tick>Number.MAX_SAFE_INTEGER-MAX_SESSION_TTL_TICKS)refuse();
  let id;
  for(let i=0;i<8;i++){
   const candidate=randomBytes(16).toString('hex');
   if(!active.has(candidate)&&!retired.has(candidate)){id=candidate;break;}
  }
  if(!id)refuse();
  const secret=randomBytes(32);
  let client,server;
  try{
   client=createFixtureAuthenticator({scope:o.scope,sessionId:id,secret,role:'client'});
   server=createAuthenticatedFixtureSession({scope:o.scope,sessionId:id,openedAt:tick,ttlTicks:o.ttlTicks,maxMessages:o.maxMessages},secret);
   active.set(id,{client,server});
  }catch(error){client?.close();server?.close();throw error;}
  finally{secret.fill(0);}
  function prepare(requestWire){
   const e=active.get(id);if(state!=='open'||!e)refuse();
   return e.client.sign(requestWire);
  }
  return Object.freeze({sessionId:id,prepare,status:()=>sessionStatus(id)});
 }
 function exchange(id,frame,tick){
  tickTo(tick);
  if(!idOk(id)||!active.has(id))refuse();
  const e=active.get(id);
  let reply;
  try{
   reply=e.server.exchange(frame,tick);
   // Only after the server has accepted the authenticated canonical frame.
   return verifyAuthenticatedFixtureResponse(e.client,JSON.parse(frame).wire,reply);
  }catch(error){
   if(reply!==undefined&&e.server.status().state==='open')retire(id,'internal-refused');
   throw error;
  }finally{
   const reason=e.server.status().state;
   if(reason!=='open')retire(id,reason);
  }
 }
 function revoke(id,tick){
  tickTo(tick);
  if(!idOk(id))refuse();
  if(!active.has(id))return false;
  retire(id,'revoked');return true;
 }
 function advance(tick){tickTo(tick);return status();}
 function close(){if(state!=='open')return false;stop('closed');return true;}
 return Object.freeze({open,exchange,revoke,advance,close,status,sessionStatus});
}
