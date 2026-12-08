import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {MAX_ACTIVE_SESSIONS,MAX_ISSUED_SESSIONS,createFixtureSessionRegistry} from './fixture-registry.mjs';
const refuse=/NEGRESCO_IPC_(REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED/;
const options=()=>({scope:'synthetic-fixture',openedAt:10,ttlTicks:20,maxMessages:3,maxActive:2,maxIssued:4});
const create=(patch={})=>createFixtureSessionRegistry({...options(),...patch});
const wire=(id,seq=1,n=seq)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:id,sequence:seq,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})});
test('registry creates an opaque client handle and authenticated exchange',()=>{
 const r=create(),c=r.open(10),q=wire(c.sessionId),res=r.exchange(c.sessionId,c.prepare(q),10);
 assert.match(c.sessionId,/^[a-f0-9]{32}$/);assert.ok(Object.isFrozen(c)&&Object.isFrozen(r)&&Object.isFrozen(res));
 assert.deepEqual(Object.keys(c).sort(),['prepare','sessionId','status']);
 assert.equal(res.sequence,1);assert.equal(res.operationsEnabled,false);assert.equal(res.runtimeConnected,false);assert.equal(res.nativeIsolationVerified,false);r.close();
});
test('concurrent sessions have distinct identifiers and independent counters',()=>{
 const r=create(),a=r.open(10),b=r.open(10);
 assert.notEqual(a.sessionId,b.sessionId);r.exchange(a.sessionId,a.prepare(wire(a.sessionId)),11);
 assert.equal(a.status().accepted,1);assert.equal(b.status().accepted,0);r.close();
});
test('captured frame from another active session is rejected',()=>{
 const r=create(),a=r.open(10),b=r.open(10),f=a.prepare(wire(a.sessionId));
 assert.throws(()=>r.exchange(b.sessionId,f,10),refuse);assert.equal(b.status().accepted,0);
 r.exchange(a.sessionId,f,10);r.close();
});
test('client handle refuses foreign request envelopes',()=>{
 const r=create(),a=r.open(10),b=r.open(10);
 assert.throws(()=>a.prepare(wire(b.sessionId)),refuse);r.close();
});
test('replay within active session is rejected',()=>{
 const r=create(),a=r.open(10),f=a.prepare(wire(a.sessionId));r.exchange(a.sessionId,f,10);
 assert.throws(()=>r.exchange(a.sessionId,f,11),refuse);assert.equal(a.status().accepted,1);r.close();
});
test('duplicate nested request IDs are refused without consuming quota',()=>{
 const r=create(),a=r.open(10);r.exchange(a.sessionId,a.prepare(wire(a.sessionId)),10);
 assert.throws(()=>r.exchange(a.sessionId,a.prepare(wire(a.sessionId,2,1)),11),refuse);
 assert.equal(a.status().accepted,1);r.close();
});
test('active capacity rejects without eviction',()=>{
 const r=create(),a=r.open(10),b=r.open(10);assert.throws(()=>r.open(10),refuse);
 assert.equal(r.status().active,2);assert.equal(a.status().state,'open');assert.equal(b.status().state,'open');r.close();
});
test('revocation retires both authenticators and preserves tombstone',()=>{
 const r=create(),a=r.open(10),f=a.prepare(wire(a.sessionId));
 assert.equal(r.revoke(a.sessionId,11),true);assert.equal(r.revoke(a.sessionId,11),false);
 assert.equal(a.status().state,'revoked');assert.equal(a.status().authenticationClosed,true);assert.equal(a.status().clientAuthenticationClosed,true);
 assert.throws(()=>a.prepare(wire(a.sessionId)),refuse);assert.throws(()=>r.exchange(a.sessionId,f,11),refuse);r.close();
});
test('new session after revocation cannot accept an old captured frame',()=>{
 const r=create(),a=r.open(10),f=a.prepare(wire(a.sessionId));r.revoke(a.sessionId,11);
 const b=r.open(11);assert.notEqual(a.sessionId,b.sessionId);assert.throws(()=>r.exchange(b.sessionId,f,11),refuse);r.close();
});
test('lifetime issuance cap never evicts tombstones to make room',()=>{
 const r=create({maxActive:1,maxIssued:2}),a=r.open(10);r.revoke(a.sessionId,11);
 const b=r.open(11);r.revoke(b.sessionId,12);assert.throws(()=>r.open(12),refuse);
 assert.equal(r.status().issued,2);assert.equal(r.status().retired,2);assert.equal(a.status().state,'revoked');r.close();
});
test('idle expiration sweeps all expired sessions',()=>{
 const r=create(),a=r.open(10),b=r.open(15);r.advance(30);
 assert.equal(a.status().state,'expired');assert.equal(a.status().clientAuthenticationClosed,true);
 assert.equal(b.status().state,'open');r.advance(35);assert.equal(b.status().state,'expired');assert.equal(r.status().active,0);r.close();
});
test('expired session cannot be used or reopened',()=>{
 const r=create(),a=r.open(10),f=a.prepare(wire(a.sessionId));assert.throws(()=>r.exchange(a.sessionId,f,30),refuse);
 assert.equal(a.status().state,'expired');assert.throws(()=>a.prepare(wire(a.sessionId)),refuse);r.close();
});
test('last quota response is verified before both keys close',()=>{
 const r=create({maxMessages:1}),a=r.open(10);
 assert.equal(r.exchange(a.sessionId,a.prepare(wire(a.sessionId)),10).sequence,1);
 assert.equal(a.status().state,'exhausted');assert.equal(a.status().authenticationClosed,true);assert.equal(a.status().clientAuthenticationClosed,true);
 assert.equal(r.status().active,0);r.close();
});
test('global logical clock rollback seals all sessions',()=>{
 const r=create(),a=r.open(10),b=r.open(11);assert.throws(()=>r.advance(10),refuse);
 assert.equal(r.status().state,'clock-refused');assert.equal(a.status().state,'clock-refused');assert.equal(b.status().clientAuthenticationClosed,true);
 assert.throws(()=>r.open(12),refuse);
});
test('invalid clock input closes the registry',()=>{
 const r=create(),a=r.open(10);assert.throws(()=>r.advance(NaN),refuse);assert.equal(a.status().clientAuthenticationClosed,true);assert.equal(r.status().state,'clock-refused');
});
test('close retires every active session and is idempotent',()=>{
 const r=create(),a=r.open(10),b=r.open(10);assert.equal(r.close(),true);assert.equal(r.close(),false);
 assert.equal(r.status().active,0);assert.equal(a.status().state,'closed');assert.equal(b.status().authenticationClosed,true);assert.throws(()=>r.open(10),refuse);
});
test('unknown session is never created by exchange or status',()=>{
 const r=create(),id='0'.repeat(32);assert.throws(()=>r.exchange(id,'{}',10),refuse);assert.throws(()=>r.sessionStatus(id),refuse);
 assert.equal(r.revoke(id,10),false);assert.equal(r.status().issued,0);r.close();
});
test('tampered frame does not consume accepted count',()=>{
 const r=create(),a=r.open(10),f=JSON.parse(a.prepare(wire(a.sessionId)));f.tag='0'.repeat(64);
 assert.throws(()=>r.exchange(a.sessionId,JSON.stringify(f),10),refuse);assert.equal(a.status().accepted,0);r.close();
});
test('bounded issuance keeps unique session identifiers across sequential revocations',()=>{
 const r=create({maxActive:1,maxIssued:MAX_ISSUED_SESSIONS}),ids=new Set();
 for(let i=0;i<MAX_ISSUED_SESSIONS;i++){const a=r.open(10);assert.ok(!ids.has(a.sessionId));ids.add(a.sessionId);r.revoke(a.sessionId,10);}
 assert.equal(r.status().retired,MAX_ISSUED_SESSIONS);assert.throws(()=>r.open(10),refuse);r.close();
});
test('rejects invalid limits, scope and extra fields',()=>{
 for(const patch of [{scope:'real-mod'},{maxActive:0},{maxActive:MAX_ACTIVE_SESSIONS+1},{maxIssued:MAX_ISSUED_SESSIONS+1},{maxIssued:1},{ttlTicks:0},{maxMessages:129},{openedAt:-1},{extra:true}])assert.throws(()=>create(patch),refuse);
});
test('option getters are refused without invoking them',()=>{
 const o=options();let called=false;Object.defineProperty(o,'maxActive',{enumerable:true,get(){called=true;return 2;}});
 assert.throws(()=>createFixtureSessionRegistry(o),refuse);assert.equal(called,false);
});
