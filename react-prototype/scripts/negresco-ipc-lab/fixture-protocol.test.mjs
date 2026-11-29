import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,MAX_WIRE_BYTES,encodeFixtureRequest,decodeFixtureRequest,simulateFixtureExchange,verifyFixtureResponse} from './fixture-protocol.mjs';
const refusal=/NEGRESCO_IPC_FIXTURE_REFUSED/;
const id='ab'.repeat(16);
const request=(kind='protocol.describe',payload={})=>({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:id,kind,payload});
const wire=()=>encodeFixtureRequest(request());
test('canonical describe roundtrip returns a frozen disconnected response',()=>{
 const q=decodeFixtureRequest(wire()),r=verifyFixtureResponse(wire(),simulateFixtureExchange(wire()));
 assert.deepEqual(q,request());
 assert.ok(Object.isFrozen(q)&&Object.isFrozen(q.payload)&&Object.isFrozen(r)&&Object.isFrozen(r.payload));
 assert.deepEqual(r.payload,{version:1,maxWireBytes:1024,transportConnected:false});
 assert.equal(r.operationsEnabled,false);assert.equal(r.nativeIsolationVerified,false);assert.equal(r.runtimeConnected,false);
});
for(const [scenario,declared] of [['missing',0],['network',5],['cpu',5],['quarantine',5],['complete',6]]){
 test('preview '+scenario+' never grants authorization',()=>{
  const q=encodeFixtureRequest(request('diagnostic.preview',{scenario}));
  const r=verifyFixtureResponse(q,simulateFixtureExchange(q));
  assert.deepEqual(r.payload,{scenario,declared,verified:0});
  assert.equal(r.operationsEnabled,false);assert.equal(r.nativeIsolationVerified,false);
 });
}
for(const [label,mutate] of [
 ['schema',q=>q.schema='negresco.synthetic-diagnostic.v1'],
 ['version',q=>q.schema='negresco.ipc-fixture.v2'],
 ['real scope',q=>q.scope='real-mod'],
 ['direction',q=>q.direction='response'],
 ['bad id',q=>q.requestId='ABC'],
 ['unknown kind',q=>q.kind='file.read'],
 ['extra authority',q=>q.operationsEnabled=true],
 ['extra payload',q=>q.payload={path:'mod.cfg'}],
 ['missing payload',q=>delete q.payload],
 ['array payload',q=>q.payload=[]],
 ['invalid scenario',q=>{q.kind='diagnostic.preview';q.payload={scenario:'real'};}],
 ['extra scenario data',q=>{q.kind='diagnostic.preview';q.payload={scenario:'complete',verified:6};}]
]){
 test('rejects '+label,()=>{const q=request();mutate(q);assert.throws(()=>encodeFixtureRequest(q),refusal);assert.throws(()=>decodeFixtureRequest(JSON.stringify(q)),refusal);});
}
test('rejects getters without invoking them',()=>{
 const q=request();let called=false;
 Object.defineProperty(q,'payload',{enumerable:true,get(){called=true;return {};}});
 assert.throws(()=>encodeFixtureRequest(q),refusal);assert.equal(called,false);
});
test('rejects duplicate keys, alternative ordering and escaping',()=>{
 for(const value of [wire().replace('"scope":','"scope":"synthetic-fixture","scope":'),wire()+' ',wire().replace('protocol.describe','protocol.\\u0064escribe'),JSON.stringify({...request(),schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:id,kind:'protocol.describe',payload:{}}).replace(/^\{"schema":"[^"]+",/,'{')])assert.throws(()=>decodeFixtureRequest(value),refusal);
});
test('rejects malformed and oversized wire before exchange',()=>{
 for(const v of [null,{},Buffer.from(wire()),'', '{','[]','null',' '.repeat(MAX_WIRE_BYTES+1),'é',wire()+'\n'])assert.throws(()=>simulateFixtureExchange(v),refusal);
});
test('rejects response mutation, mismatch and reflected request',()=>{
 const q=wire(),r=simulateFixtureExchange(q);
 const other=encodeFixtureRequest({...request(),requestId:'cd'.repeat(16)});
 for(const v of [r.replace('"operationsEnabled":false','"operationsEnabled":true'),r.replace('"nativeIsolationVerified":false','"nativeIsolationVerified":true'),r.replace('"runtimeConnected":false','"runtimeConnected":true'),r+' ',q,simulateFixtureExchange(other)])assert.throws(()=>verifyFixtureResponse(q,v),refusal);
});
test('same request produces identical fixture bytes, not a replay guarantee',()=>{
 assert.equal(simulateFixtureExchange(wire()),simulateFixtureExchange(wire()));
});
