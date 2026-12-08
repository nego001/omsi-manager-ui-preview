// F4.04A.1: offline synthetic wire contract; no Electron, IPC transport or authority.
export const SCHEMA='negresco.ipc-fixture.v1';
export const MAX_WIRE_BYTES=1024;
const scenarios=Object.freeze(['missing','network','cpu','quarantine','complete']);
const requestIdPattern=/^[a-f0-9]{32}$/;
const refuse=()=>{throw Error('NEGRESCO_IPC_FIXTURE_REFUSED');};
const idOk=id=>typeof id==='string'&&requestIdPattern.test(id);
function exact(value,keys){
 if(!value||typeof value!=='object'||Object.getPrototypeOf(value)!==Object.prototype||
   Reflect.ownKeys(value).length!==keys.length)refuse();
 const result={};
 for(const key of keys){
  const d=Object.getOwnPropertyDescriptor(value,key);
  if(!d||!d.enumerable||!Object.hasOwn(d,'value'))refuse();
  result[key]=d.value;
 }
 return result;
}
function canonicalRequest(value){
 const q=exact(value,['schema','scope','direction','requestId','kind','payload']);
 if(q.schema!==SCHEMA||q.scope!=='synthetic-fixture'||q.direction!=='request'||!idOk(q.requestId))refuse();
 let payload;
 if(q.kind==='protocol.describe'){exact(q.payload,[]);payload={};}
 else if(q.kind==='diagnostic.preview'){
  const p=exact(q.payload,['scenario']);
  if(!scenarios.includes(p.scenario))refuse();
  payload={scenario:p.scenario};
 }else refuse();
 return {schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:q.requestId,kind:q.kind,payload};
}
function readWire(wire){
 // The v1 fixture protocol intentionally uses only canonical ASCII JSON.
 // Never coerce objects, decode replacement characters or parse unbounded input.
 if(typeof wire!=='string'||wire.length===0||wire.length>MAX_WIRE_BYTES||/[^\x20-\x7e]/.test(wire))refuse();
 try{return JSON.parse(wire);}catch{refuse();}
}
export function decodeFixtureRequest(wire){
 const q=canonicalRequest(readWire(wire));
 if(JSON.stringify(q)!==wire)refuse(); // refuses duplicate keys, alternate encodings, whitespace, and order
 return Object.freeze({...q,payload:Object.freeze(q.payload)});
}
export function encodeFixtureRequest(request){
 const wire=JSON.stringify(canonicalRequest(request));
 if(wire.length>MAX_WIRE_BYTES)refuse();
 return wire;
}
function responseFor(q){
 const payload=q.kind==='protocol.describe'?
  {version:1,maxWireBytes:MAX_WIRE_BYTES,transportConnected:false}:
  {scenario:q.payload.scenario,declared:q.payload.scenario==='missing'?0:q.payload.scenario==='complete'?6:5,verified:0};
 return {schema:SCHEMA,scope:'synthetic-fixture',direction:'response',requestId:q.requestId,kind:q.kind,
  outcome:'fixture-only',payload,operationsEnabled:false,nativeIsolationVerified:false,runtimeConnected:false};
}
// Pure function: no channels, callbacks, filesystem, process, persistence, clock or network.
export function simulateFixtureExchange(wire){
 const q=decodeFixtureRequest(wire);
 return JSON.stringify(responseFor(q));
}
export function verifyFixtureResponse(requestWire,responseWire){
 const q=decodeFixtureRequest(requestWire);
 readWire(responseWire);
 if(responseWire!==JSON.stringify(responseFor(q)))refuse();
 const expected=responseFor(q);
 return Object.freeze({...expected,payload:Object.freeze(expected.payload)});
}
