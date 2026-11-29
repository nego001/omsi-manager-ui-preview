// F4.04A.3: offline HMAC fixture, not transport authentication or native attestation.
import {createHmac,hkdfSync,timingSafeEqual} from 'node:crypto';
import {decodeSessionRequest,verifySessionResponse,createFixtureSession,MAX_SESSION_WIRE_BYTES} from './fixture-session.mjs';
export const AUTH_SCHEMA='negresco.ipc-auth-fixture.v1';
export const MAX_AUTH_WIRE_BYTES=4096;
const refuse=()=>{throw Error('NEGRESCO_IPC_AUTH_REFUSED');};
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const ascii=(v,max)=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[^\x20-\x7e]/.test(v);
function exact(v,keys){
 if(!v||typeof v!=='object'||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==keys.length)refuse();
 const out={};
 for(const k of keys){const d=Object.getOwnPropertyDescriptor(v,k);if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();out[k]=d.value;}
 return out;
}
function parse(wire){
 if(!ascii(wire,MAX_AUTH_WIRE_BYTES))refuse();
 try{return JSON.parse(wire);}catch{refuse();}
}
const body=(sessionId,direction,wire)=>({schema:AUTH_SCHEMA,scope:'synthetic-fixture',sessionId,direction,wire});
export function createFixtureAuthenticator(options){
 const {scope,sessionId,secret,role}=exact(options,['scope','sessionId','secret','role']);
 if(scope!=='synthetic-fixture'||!idOk(sessionId)||!Buffer.isBuffer(secret)||secret.length!==32||!['client','server'].includes(role))refuse();
 // The caller retains its own key; only our owned copies are erased on close.
 const owned=Buffer.from(secret);
 let requestKey,responseKey;
 try{
  requestKey=Buffer.from(hkdfSync('sha256',owned,Buffer.from(sessionId,'hex'),Buffer.from(AUTH_SCHEMA+':request'),32));
  responseKey=Buffer.from(hkdfSync('sha256',owned,Buffer.from(sessionId,'hex'),Buffer.from(AUTH_SCHEMA+':response'),32));
 }finally{owned.fill(0);}
 let closed=false;
 const outbound=role==='client'?'request':'response',inbound=role==='client'?'response':'request';
 const mac=(direction,b)=>createHmac('sha256',direction==='request'?requestKey:responseKey).update(JSON.stringify(b),'ascii').digest();
 function checkInner(direction,wire){
  if(!ascii(wire,MAX_SESSION_WIRE_BYTES))refuse();
  if(direction==='request'){
   if(decodeSessionRequest(wire).sessionId!==sessionId)refuse();
  }else{
   const r=parse(wire);
   if(r?.sessionId!==sessionId||r.direction!=='response')refuse();
  }
 }
 function sign(wire){
  if(closed)refuse();
  checkInner(outbound,wire);
  const b=body(sessionId,outbound,wire);
  const frame=JSON.stringify({...b,tag:mac(outbound,b).toString('hex')});
  if(!ascii(frame,MAX_AUTH_WIRE_BYTES))refuse();
  return frame;
 }
 function verify(frame){
  if(closed)refuse();
  const f=exact(parse(frame),['schema','scope','sessionId','direction','wire','tag']);
  if(f.schema!==AUTH_SCHEMA||f.scope!=='synthetic-fixture'||f.sessionId!==sessionId||f.direction!==inbound||
   !ascii(f.wire,MAX_SESSION_WIRE_BYTES)||typeof f.tag!=='string'||!(/^[a-f0-9]{64}$/).test(f.tag))refuse();
  const b=body(sessionId,inbound,f.wire);
  if(JSON.stringify({...b,tag:f.tag})!==frame)refuse();
  const expected=mac(inbound,b);
  if(!timingSafeEqual(expected,Buffer.from(f.tag,'hex')))refuse();
  checkInner(inbound,f.wire);
  return f.wire;
 }
 function close(){if(closed)return false;closed=true;requestKey.fill(0);responseKey.fill(0);return true;}
 function status(){return Object.freeze({scope,sessionId,role,closed,operationsEnabled:false,runtimeConnected:false,nativeIsolationVerified:false});}
 return Object.freeze({sign,verify,close,status});
}
export function createAuthenticatedFixtureSession(options,secret){
 const base=createFixtureSession(options);
 const sessionId=base.status().sessionId;
 const server=createFixtureAuthenticator({scope:'synthetic-fixture',sessionId,secret,role:'server'});
 function cleanup(){if(base.status().state!=='open')server.close();}
 function exchange(frame,tick){
  try{
   base.advance(tick);
   const request=server.verify(frame);
   const reply=base.exchange(request,tick);
   verifySessionResponse(request,reply);
   return server.sign(reply);
  }finally{cleanup();}
 }
 function advance(tick){try{return base.advance(tick);}finally{cleanup();}}
 function close(){const result=base.close();server.close();return result;}
 function status(){return Object.freeze({...base.status(),authenticationClosed:server.status().closed});}
 return Object.freeze({exchange,advance,close,status});
}
// Authentication alone is not semantic verification: correlate the nested response as well.
export function verifyAuthenticatedFixtureResponse(client,requestWire,frame){
 return verifySessionResponse(requestWire,client.verify(frame));
}
