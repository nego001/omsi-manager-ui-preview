import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest,verifyFixtureResponse} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,MAX_SESSION_WIRE_BYTES,MAX_SESSION_MESSAGES,MAX_SESSION_TTL_TICKS,createFixtureSession,encodeSessionRequest,decodeSessionRequest,verifySessionResponse} from './fixture-session.mjs';
const refuse=/NEGRESCO_IPC_SESSION_REFUSED/;
const sessionId='ab'.repeat(16),foreign='cd'.repeat(16);
const opts=()=>({scope:'synthetic-fixture',sessionId,openedAt:100,ttlTicks:50,maxMessages:3});
const create=patch=>createFixtureSession({...opts(),...patch});
const inner=(n,kind='protocol.describe',payload={})=>encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind,payload});
const envelope=(sequence=1,n=sequence,id=sessionId)=>({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:id,sequence,requestWire:inner(n)});
const wire=(sequence=1,n=sequence,id=sessionId)=>encodeSessionRequest(envelope(sequence,n,id));
test('first exchange correlates session sequence and nested fixture response',()=>{
 const s=create(),q=wire(),r=verifySessionResponse(q,s.exchange(q,100));
 assert.ok(Object.isFrozen(s)&&Object.isFrozen(r)&&Object.isFrozen(decodeSessionRequest(q)));
 assert.equal(r.sessionId,sessionId);assert.equal(r.sequence,1);
 assert.equal(verifyFixtureResponse(inner(1),r.responseWire).payload.version,1);
 for(const k of ['operationsEnabled','runtimeConnected','nativeIsolationVerified'])assert.equal(r[k],false);
 assert.equal(s.status().accepted,1);assert.equal(s.status().nextSequence,2);
});
test('nested complete scenario still returns zero verified domains',()=>{
 const s=create(),q=encodeSessionRequest({...envelope(),requestWire:inner(1,'diagnostic.preview',{scenario:'complete'})});
 const r=verifySessionResponse(q,s.exchange(q,101));
 assert.deepEqual(verifyFixtureResponse(decodeSessionRequest(q).requestWire,r.responseWire).payload,{scenario:'complete',declared:6,verified:0});
 assert.equal(r.operationsEnabled,false);
});
test('rejects identical replay without consuming another sequence',()=>{
 const s=create(),q=wire();s.exchange(q,100);
 assert.throws(()=>s.exchange(q,101),refuse);assert.equal(s.status().accepted,1);
 s.exchange(wire(2),102);assert.equal(s.status().accepted,2);
});
test('rejects reused request identifier at the next sequence',()=>{
 const s=create();s.exchange(wire(),100);
 assert.throws(()=>s.exchange(wire(2,1),101),refuse);assert.equal(s.status().nextSequence,2);
 s.exchange(wire(2),102);
});
test('rejects future and stale sequences without accepting them',()=>{
 const s=create();assert.throws(()=>s.exchange(wire(2),100),refuse);
 s.exchange(wire(),101);assert.throws(()=>s.exchange(wire(1,3),102),refuse);
 assert.equal(s.status().accepted,1);
});
test('rejects foreign session envelope',()=>{
 const s=create();assert.throws(()=>s.exchange(wire(1,1,foreign),100),refuse);
 assert.equal(s.status().accepted,0);
});
test('expiration is exclusive at the deadline',()=>{
 const s=create();s.exchange(wire(),149);
 assert.throws(()=>s.exchange(wire(2),150),refuse);
 assert.equal(s.status().state,'expired');assert.equal(s.status().nextSequence,null);
 assert.throws(()=>s.exchange(wire(2),149),refuse);
});
test('trusted advance expires an idle session',()=>{
 const s=create();assert.equal(s.advance(149).state,'open');
 assert.throws(()=>s.advance(150),refuse);assert.equal(s.status().state,'expired');
});
test('clock rollback seals the session',()=>{
 const s=create();s.advance(120);assert.throws(()=>s.exchange(wire(),119),refuse);
 assert.equal(s.status().state,'clock-refused');assert.throws(()=>s.exchange(wire(),121),refuse);
});
test('noninteger clock input seals the session',()=>{
 const s=create();assert.throws(()=>s.advance(100.5),refuse);assert.equal(s.status().state,'clock-refused');
});
test('invalid message does not stop logical time or consume quota',()=>{
 const s=create();assert.throws(()=>s.exchange('bad',130),refuse);
 assert.equal(s.status().lastTick,130);assert.equal(s.status().accepted,0);
 s.exchange(wire(),131);assert.equal(s.status().accepted,1);
});
test('quota seals after the final accepted response',()=>{
 const s=create({maxMessages:2});s.exchange(wire(),100);
 const q=wire(2);assert.equal(verifySessionResponse(q,s.exchange(q,101)).sequence,2);
 assert.equal(s.status().state,'exhausted');assert.equal(s.status().nextSequence,null);
 assert.throws(()=>s.exchange(wire(3),102),refuse);assert.equal(s.close(),false);
});
test('close is idempotent and cannot reopen',()=>{
 const s=create();assert.equal(s.close(),true);assert.equal(s.close(),false);
 assert.equal(s.status().state,'closed');assert.throws(()=>s.exchange(wire(),100),refuse);
 assert.throws(()=>s.advance(100),refuse);
});
test('maximum session quota and TTL are bounded',()=>{
 const s=create({maxMessages:MAX_SESSION_MESSAGES,ttlTicks:MAX_SESSION_TTL_TICKS});
 for(let i=1;i<=MAX_SESSION_MESSAGES;i++)s.exchange(wire(i),100+i);
 assert.equal(s.status().accepted,128);assert.equal(s.status().state,'exhausted');
});
test('refuses invalid options and unsafe deadlines',()=>{
 for(const patch of [{scope:'real-mod'},{sessionId:'x'},{ttlTicks:0},{ttlTicks:MAX_SESSION_TTL_TICKS+1},{maxMessages:0},{maxMessages:129},{openedAt:-1},{openedAt:Number.MAX_SAFE_INTEGER},{extra:true}])assert.throws(()=>create(patch),refuse);
});
test('refuses noncanonical and oversized session wire',()=>{
 for(const value of [wire()+' ',wire().replace('"sequence":1','"sequence":1,"sequence":1'),'{','x'.repeat(MAX_SESSION_WIRE_BYTES+1),Buffer.from(wire()),'é'])assert.throws(()=>decodeSessionRequest(value),refuse);
});
test('refuses wrong direction schema sequence or extra fields',()=>{
 for(const patch of [{direction:'response'},{schema:'negresco.ipc-fixture.v1'},{scope:'real-mod'},{sequence:0},{sequence:129},{sequence:1.5},{operationsEnabled:true}])assert.throws(()=>encodeSessionRequest({...envelope(),...patch}),refuse);
});
test('rejects malformed nested protocol message',()=>{
 assert.throws(()=>encodeSessionRequest({...envelope(),requestWire:'{}'}),/NEGRESCO_IPC_FIXTURE_REFUSED/);
});
test('response verification rejects wrong session sequence or authority',()=>{
 const q=wire(),s=create(),r=s.exchange(q,100);
 for(const value of [r.replace(sessionId,foreign),r.replace('"sequence":1','"sequence":2'),r.replace('"operationsEnabled":false','"operationsEnabled":true'),r.replace('"runtimeConnected":false','"runtimeConnected":true'),r+' ',q])assert.throws(()=>verifySessionResponse(q,value),refuse);
});
test('separate fixture instances do not imply global replay protection',()=>{
 const a=create(),b=create();const q=wire();
 assert.equal(a.exchange(q,100),b.exchange(q,100));
 assert.equal(a.status().accepted,1);assert.equal(b.status().accepted,1);
});
test('session option getters are refused without invocation',()=>{
 const o=opts();let called=false;Object.defineProperty(o,'ttlTicks',{enumerable:true,get(){called=true;return 50;}});
 assert.throws(()=>createFixtureSession(o),refuse);assert.equal(called,false);
});
