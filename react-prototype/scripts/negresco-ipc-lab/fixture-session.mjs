// F4.04A.2: offline, bounded session simulation; no transport or authentication.
import {decodeFixtureRequest,simulateFixtureExchange,verifyFixtureResponse} from './fixture-protocol.mjs';
export const SESSION_SCHEMA='negresco.ipc-session-fixture.v1';
export const MAX_SESSION_WIRE_BYTES=2048;
export const MAX_SESSION_MESSAGES=128;
export const MAX_SESSION_TTL_TICKS=60000;
const refuse=()=>{throw Error('NEGRESCO_IPC_SESSION_REFUSED');};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
function exact(value,keys){
 if(!value||typeof value!=='object'||Object.getPrototypeOf(value)!==Object.prototype||Reflect.ownKeys(value).length!==keys.length)refuse();
 const out={};
 for(const key of keys){
  const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  out[key]=d.value;
 }
 return out;
}
function read(wire){
 if(typeof wire!=='string'||wire.length===0||wire.length>MAX_SESSION_WIRE_BYTES||/[^\x20-\x7e]/.test(wire))refuse();
 try{return JSON.parse(wire);}catch{refuse();}
}
function canonicalRequest(value){
 const q=exact(value,['schema','scope','direction','sessionId','sequence','requestWire']);
 if(q.schema!==SESSION_SCHEMA||q.scope!=='synthetic-fixture'||q.direction!=='request'||!idOk(q.sessionId)||!int(q.sequence,1,MAX_SESSION_MESSAGES))refuse();
 decodeFixtureRequest(q.requestWire);
 return {schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:q.sessionId,sequence:q.sequence,requestWire:q.requestWire};
}
export function encodeSessionRequest(value){
 const wire=JSON.stringify(canonicalRequest(value));
 if(wire.length>MAX_SESSION_WIRE_BYTES)refuse();
 return wire;
}
export function decodeSessionRequest(wire){
 const q=canonicalRequest(read(wire));
 if(JSON.stringify(q)!==wire)refuse();
 return Object.freeze(q);
}
function responseFor(q){
 const responseWire=simulateFixtureExchange(q.requestWire);
 verifyFixtureResponse(q.requestWire,responseWire);
 return {schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'response',sessionId:q.sessionId,sequence:q.sequence,responseWire,
  operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false};
}
export function verifySessionResponse(requestWire,responseWire){
 const q=decodeSessionRequest(requestWire);
 read(responseWire);
 const expected=responseFor(q);
 if(responseWire!==JSON.stringify(expected))refuse();
 return Object.freeze(expected);
}
// Logical time is supplied by the trusted fixture harness, not the message.
// No timer, global session registry, secret, sender identity or production replay guarantee.
export function createFixtureSession(options){
 const o=exact(options,['scope','sessionId','openedAt','ttlTicks','maxMessages']);
 if(o.scope!=='synthetic-fixture'||!idOk(o.sessionId)||!int(o.openedAt,0,Number.MAX_SAFE_INTEGER-MAX_SESSION_TTL_TICKS)||
  !int(o.ttlTicks,1,MAX_SESSION_TTL_TICKS)||!int(o.maxMessages,1,MAX_SESSION_MESSAGES))refuse();
 const deadline=o.openedAt+o.ttlTicks;
 let lastTick=o.openedAt,accepted=0,state='open';
 const seen=new Set();
 function seal(reason){state=reason;seen.clear();}
 function status(){return Object.freeze({scope:o.scope,sessionId:o.sessionId,state,accepted,nextSequence:state==='open'?accepted+1:null,lastTick,deadline,maxMessages:o.maxMessages,operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false});}
 function checkTime(tick){
  if(state!=='open')refuse();
  if(!int(tick,lastTick,Number.MAX_SAFE_INTEGER)){seal('clock-refused');refuse();}
  lastTick=tick;
  if(tick>=deadline){seal('expired');refuse();}
 }
 function exchange(wire,tick){
  checkTime(tick);
  const q=decodeSessionRequest(wire);
  const inner=decodeFixtureRequest(q.requestWire);
  if(q.sessionId!==o.sessionId||q.sequence!==accepted+1||seen.has(inner.requestId))refuse();
  const reply=JSON.stringify(responseFor(q));
  if(reply.length>MAX_SESSION_WIRE_BYTES)refuse();
  verifySessionResponse(wire,reply);
  seen.add(inner.requestId);accepted++;
  if(accepted===o.maxMessages)seal('exhausted');
  return reply;
 }
 function advance(tick){checkTime(tick);return status();}
 function close(){if(state!=='open')return false;seal('closed');return true;}
 return Object.freeze({exchange,advance,status,close});
}
