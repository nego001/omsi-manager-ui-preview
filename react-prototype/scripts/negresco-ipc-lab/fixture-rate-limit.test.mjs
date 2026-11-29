import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {MAX_AUTH_WIRE_BYTES} from './fixture-auth.mjs';
import {createRateLimitedFixtureRegistry,MAX_WINDOW_ATTEMPTS,MAX_WINDOW_BYTES,MAX_WINDOW_TICKS} from './fixture-rate-limit.mjs';
const refuse=/NEGRESCO_IPC_(RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED/;
const options=()=>({scope:'synthetic-fixture',openedAt:10,ttlTicks:100,maxMessages:128,maxActive:3,maxIssued:8});
const policy=()=>({windowTicks:10,globalAttempts:5,globalBytes:20000,sessionAttempts:2,sessionBytes:10000});
const create=(patch={},opts={})=>createRateLimitedFixtureRegistry({...options(),...opts},{...policy(),...patch});
const wire=(id,n=1)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:id,sequence:n,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})});
const frame=(a,n=1)=>a.prepare(wire(a.sessionId,n));
const send=(r,a,n,tick=10)=>r.exchange(a.sessionId,frame(a,n),tick);
test('valid exchange debits exact ASCII bytes and attempts',()=>{
 const r=create(),a=r.open(10),f=frame(a),v=r.exchange(a.sessionId,f,10);
 assert.deepEqual(r.status().global,{attempts:1,bytes:f.length});assert.deepEqual(a.status().budget,{attempts:1,bytes:f.length});
 assert.equal(v.operationsEnabled,false);assert.equal(v.runtimeConnected,false);assert.equal(v.nativeIsolationVerified,false);r.close();
});
test('session cap rejects without consuming underlying sequence',()=>{
 const r=create(),a=r.open(10);send(r,a,1);send(r,a,2);
 assert.throws(()=>send(r,a,3),refuse);assert.equal(a.status().accepted,2);assert.equal(r.status().global.attempts,3);r.close();
});
test('another session retains its own budget',()=>{
 const r=create(),a=r.open(10),b=r.open(10);send(r,a,1);send(r,a,2);
 assert.throws(()=>send(r,a,3),refuse);send(r,b,1);assert.equal(b.status().accepted,1);r.close();
});
test('global limit cannot be bypassed by alternating sessions',()=>{
 const r=create({globalAttempts:3}),a=r.open(10),b=r.open(10);
 send(r,a,1);send(r,b,1);send(r,a,2);assert.throws(()=>send(r,b,2),refuse);
 assert.equal(r.status().global.attempts,3);assert.equal(b.status().accepted,1);r.close();
});
test('boundary replenishes exactly one window with no quota carryover',()=>{
 const r=create(),a=r.open(10);send(r,a,1);send(r,a,2);
 assert.throws(()=>send(r,a,3,19),refuse);send(r,a,3,20);
 assert.equal(r.status().window,1);assert.equal(a.status().budget.attempts,1);r.advance(55);
 assert.equal(r.status().window,4);assert.deepEqual(r.status().global,{attempts:0,bytes:0});r.close();
});
test('session byte budget rejects before underlying exchange',()=>{
 const r=create({sessionBytes:1}),a=r.open(10);assert.throws(()=>send(r,a,1),refuse);
 assert.equal(a.status().accepted,0);assert.deepEqual(a.status().budget,{attempts:1,bytes:0});r.close();
});
test('global byte budget rejects across distinct sessions',()=>{
 const r=create({globalBytes:900,sessionBytes:900}),a=r.open(10),b=r.open(10);
 const f=frame(a),g=frame(b);assert.ok(f.length<=900&&f.length+g.length>900);
 r.exchange(a.sessionId,f,10);assert.throws(()=>r.exchange(b.sessionId,g,10),refuse);
 assert.equal(b.status().accepted,0);assert.equal(r.status().global.bytes,f.length);r.close();
});
test('malformed authentication consumes both attempt and byte budgets',()=>{
 const r=create(),a=r.open(10);assert.throws(()=>r.exchange(a.sessionId,'{}',10),refuse);
 assert.deepEqual(a.status().budget,{attempts:1,bytes:2});assert.equal(a.status().accepted,0);r.close();
});
test('replay consumes budget without a second accepted message',()=>{
 const r=create(),a=r.open(10),f=frame(a);r.exchange(a.sessionId,f,10);
 assert.throws(()=>r.exchange(a.sessionId,f,10),refuse);
 assert.equal(a.status().budget.attempts,2);assert.equal(a.status().accepted,1);r.close();
});
test('unknown identifiers consume global budget without creating buckets',()=>{
 const r=create();for(let i=0;i<5;i++)assert.throws(()=>r.exchange(i.toString(16).padStart(32,'0'),'{}',10),refuse);
 assert.equal(r.status().issued,0);assert.equal(r.status().global.attempts,5);r.close();
});
test('nonstring frames are rejected without coercion',()=>{
 const r=create(),a=r.open(10);let invoked=false;const f={toString(){invoked=true;return '{}';}};
 assert.throws(()=>r.exchange(a.sessionId,f,10),refuse);assert.equal(invoked,false);assert.equal(a.status().budget.bytes,1);r.close();
});
test('oversized frame charges bounded cost without parsing',()=>{
 const r=create(),a=r.open(10);assert.throws(()=>r.exchange(a.sessionId,'x'.repeat(MAX_AUTH_WIRE_BYTES+20000),10),refuse);
 assert.equal(a.status().budget.bytes,MAX_AUTH_WIRE_BYTES+1);assert.equal(a.status().accepted,0);r.close();
});
test('nonASCII and empty frames are refused and charged',()=>{
 const r=create(),a=r.open(10);for(const f of ['é',''])assert.throws(()=>r.exchange(a.sessionId,f,10),refuse);
 assert.deepEqual(a.status().budget,{attempts:2,bytes:2});r.close();
});
test('failed byte admission consumes an attempt but no unreserved bytes',()=>{
 const r=create({globalBytes:1,sessionBytes:1}),a=r.open(10);
 assert.throws(()=>send(r,a,1),refuse);assert.deepEqual(r.status().global,{attempts:1,bytes:0});r.close();
});
test('revoked IDs do not regain authority after window reset',()=>{
 const r=create(),a=r.open(10),f=frame(a);r.revoke(a.sessionId,11);
 assert.throws(()=>r.exchange(a.sessionId,f,20),refuse);assert.equal(a.status().state,'revoked');r.close();
});
test('expiry remains mandatory despite budget replenishment',()=>{
 const r=create({}, {ttlTicks:10}),a=r.open(10),f=frame(a);
 assert.throws(()=>r.exchange(a.sessionId,f,20),refuse);assert.equal(a.status().state,'expired');r.close();
});
test('clock rollback closes registry even after global budget is exhausted',()=>{
 const r=create({globalAttempts:2}),a=r.open(10);send(r,a,1,11);send(r,a,2,11);
 assert.throws(()=>r.exchange(a.sessionId,'{}',10),refuse);assert.equal(r.status().state,'clock-refused');assert.equal(a.status().clientAuthenticationClosed,true);
});
test('fixed window synthetic load bounds accepted work across 1000 attempts',()=>{
 const r=create({globalAttempts:20,sessionAttempts:7,globalBytes:100000,sessionBytes:40000}),a=r.open(10),b=r.open(10);
 for(let i=0;i<1000;i++){const c=i%2?a:b;try{r.exchange(c.sessionId,frame(c,c.status().accepted+1),10);}catch(e){assert.match(e.message,refuse);}}
 assert.equal(a.status().accepted,7);assert.equal(b.status().accepted,7);assert.equal(r.status().global.attempts,20);r.close();
});
test('snapshots and policy are frozen and detached',()=>{
 const p=policy(),r=createRateLimitedFixtureRegistry(options(),p),a=r.open(10);p.globalAttempts=100;
 const s=r.status();assert.ok(Object.isFrozen(s)&&Object.isFrozen(s.global)&&Object.isFrozen(s.policy)&&Object.isFrozen(a.status().budget));
 assert.equal(s.policy.globalAttempts,5);send(r,a,1);assert.equal(s.global.attempts,0);r.close();
});
test('invalid policy limits and extra keys fail closed',()=>{
 for(const patch of [{windowTicks:0},{windowTicks:MAX_WINDOW_TICKS+1},{globalAttempts:MAX_WINDOW_ATTEMPTS+1},{globalBytes:MAX_WINDOW_BYTES+1},{sessionAttempts:6},{sessionBytes:20001},{sessionAttempts:0},{extra:true}])assert.throws(()=>create(patch),refuse);
});
test('policy getters are rejected without invocation',()=>{
 const p=policy();let called=false;Object.defineProperty(p,'windowTicks',{enumerable:true,get(){called=true;return 10;}});
 assert.throws(()=>createRateLimitedFixtureRegistry(options(),p),refuse);assert.equal(called,false);
});
