import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {createRecoverableFixtureRegistry,MAX_FAILURE_THRESHOLD,MAX_COOLDOWN_TICKS,MAX_TRIPS} from './fixture-recovery.mjs';
const refuse=/NEGRESCO_IPC_(RECOVERY|QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED/;
const options={scope:'synthetic-fixture',openedAt:10,ttlTicks:100,maxMessages:128,maxActive:4,maxIssued:8};
const rate={windowTicks:10,globalAttempts:100,globalBytes:100000,sessionAttempts:50,sessionBytes:50000};
const qpolicy={maxPending:8,maxPendingBytes:32768,maxPerSession:4,maxTickets:100};
const policy={failureThreshold:2,cooldownTicks:5,maxTrips:3};
const create=(p={},r={},o={})=>createRecoverableFixtureRegistry({...options,...o},{...rate,...r},qpolicy,{...policy,...p});
const frame=(a,n=1)=>a.prepare(encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:a.sessionId,sequence:n,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})}));
const add=(r,a,n=1,t=10)=>r.enqueue({sessionId:a.sessionId,frame:frame(a,n),priority:'normal'},t);
const bad=(r,a,t=10)=>r.enqueue({sessionId:a.sessionId,frame:'{}',priority:'normal'},t);
function fail(r,a,t=10){bad(r,a,t);const v=r.drainOne(t);assert.equal(v.state,'refused');return v;}
function trip(r,a,t=10){fail(r,a,t);fail(r,a,t);}
test('valid dispatch stays closed and never grants authority',()=>{
 const r=create(),a=r.open(10);add(r,a);const v=r.drainOne(10);
 assert.equal(v.state,'completed');assert.equal(v.circuitState,'closed');assert.equal(v.retryAutomatically,false);
 assert.equal(v.operationsEnabled,false);assert.equal(v.nativeIsolationVerified,false);r.close();
});
test('first refusal below threshold does not open circuit',()=>{
 const r=create(),a=r.open(10);fail(r,a);
 assert.equal(a.status().circuit.failures,1);assert.equal(a.status().circuit.state,'closed');r.close();
});
test('consecutive refusals trip and establish logical cooldown',()=>{
 const r=create(),a=r.open(10);trip(r,a);assert.deepEqual(a.status().circuit,{state:'open',failures:2,trips:1,retryAt:15});r.close();
});
test('success resets consecutive failure count',()=>{
 const r=create(),a=r.open(10);fail(r,a);add(r,a);r.drainOne(10);fail(r,a);
 assert.equal(a.status().circuit.failures,1);assert.equal(a.status().circuit.state,'closed');r.close();
});
test('open breaker refuses new work before deadline without queue allocation',()=>{
 const r=create(),a=r.open(10);trip(r,a);assert.throws(()=>add(r,a,1,14),refuse);
 assert.equal(r.status().queue.issued,2);assert.equal(r.status().recovery.trackedTickets,0);r.close();
});
test('explicit probe at deadline is sole half-open job',()=>{
 const r=create(),a=r.open(10);trip(r,a);add(r,a,1,15);
 assert.equal(a.status().circuit.state,'half-open');assert.throws(()=>add(r,a,1,15),refuse);
 assert.equal(r.drainOne(15).state,'completed');assert.equal(a.status().circuit.state,'closed');assert.equal(a.status().circuit.failures,0);r.close();
});
test('failed probe immediately trips again without automatic requeue',()=>{
 const r=create(),a=r.open(10);trip(r,a);bad(r,a,15);const v=r.drainOne(15);
 assert.equal(v.retryAutomatically,false);assert.equal(a.status().circuit.trips,2);assert.equal(a.status().circuit.retryAt,20);assert.equal(r.drainOne(15),null);r.close();
});
test('trip limit permanently revokes the session',()=>{
 const r=create({maxTrips:2}),a=r.open(10);trip(r,a);fail(r,a,15);
 assert.equal(a.status().state,'revoked');assert.equal(a.status().circuit.state,'terminal');assert.equal(a.status().clientAuthenticationClosed,true);
 assert.throws(()=>add(r,a,1,20),refuse);r.close();
});
test('successful recovery preserves lifetime trip count',()=>{
 const r=create({maxTrips:2}),a=r.open(10);trip(r,a);add(r,a,1,15);r.drainOne(15);
 assert.equal(a.status().circuit.trips,1);trip(r,a,15);assert.equal(a.status().state,'revoked');r.close();
});
test('tripping purges queued jobs for the affected session only',()=>{
 const r=create({failureThreshold:1}),a=r.open(10),b=r.open(10);bad(r,a);add(r,a);add(r,b);
 r.drainOne(10);assert.equal(r.status().recovery.purged,1);assert.equal(r.status().queue.pending,1);
 assert.equal(r.drainOne(10).sessionId,b.sessionId);r.close();
});
test('another session remains usable during cooldown',()=>{
 const r=create(),a=r.open(10),b=r.open(10);trip(r,a);add(r,b);
 assert.equal(r.drainOne(10).state,'completed');assert.equal(b.status().circuit.state,'closed');r.close();
});
test('cancelled probe restores cooldown without counting a trip',()=>{
 const r=create(),a=r.open(10);trip(r,a);const q=add(r,a,1,15);
 assert.equal(r.cancel(q.ticket,16),true);assert.equal(a.status().circuit.state,'open');assert.equal(a.status().circuit.retryAt,21);
 assert.equal(a.status().circuit.trips,1);assert.throws(()=>add(r,a,1,20),refuse);r.close();
});
test('ordinary cancellation does not imply failure or acceptance',()=>{
 const r=create(),a=r.open(10),q=add(r,a);r.cancel(q.ticket,10);
 assert.equal(a.status().circuit.failures,0);assert.equal(a.status().accepted,0);assert.equal(r.status().recovery.trackedTickets,0);r.close();
});
test('expired session cannot be recovered by cooldown',()=>{
 const r=create({}, {},{ttlTicks:5}),a=r.open(10);trip(r,a);r.advance(15);
 assert.equal(a.status().circuit.state,'terminal');assert.throws(()=>add(r,a,1,15),refuse);r.close();
});
test('revocation clears pending recovery tickets',()=>{
 const r=create(),a=r.open(10);trip(r,a);add(r,a,1,15);r.revoke(a.sessionId,15);
 assert.equal(a.status().circuit.state,'terminal');assert.equal(r.status().queue.pending,0);assert.equal(r.status().recovery.trackedTickets,0);r.close();
});
test('successful final quota response terminates circuit and clears tracking',()=>{
 const r=create({}, {},{maxMessages:1}),a=r.open(10);add(r,a);add(r,a,2);
 assert.equal(r.drainOne(10).state,'completed');assert.equal(a.status().circuit.state,'terminal');assert.equal(r.status().recovery.trackedTickets,0);r.close();
});
test('rollback terminally clears all tracked jobs',()=>{
 const r=create(),a=r.open(10);add(r,a,1,11);assert.throws(()=>r.advance(10),refuse);
 assert.equal(a.status().circuit.state,'terminal');assert.equal(r.status().recovery.trackedTickets,0);r.close();
});
test('rate refusal is counted but never automatically retried',()=>{
 const r=create({failureThreshold:1},{sessionAttempts:1}),a=r.open(10);add(r,a);r.drainOne(10);add(r,a,2);const v=r.drainOne(10);
 assert.equal(v.state,'refused');assert.equal(v.retryAutomatically,false);assert.equal(a.status().accepted,1);assert.equal(a.status().circuit.state,'open');r.close();
});
test('backpressure rejection does not count as a dispatched failure',()=>{
 const r=create(),a=r.open(10);for(let i=1;i<=4;i++)add(r,a,i);
 assert.throws(()=>add(r,a,5),refuse);assert.equal(a.status().circuit.failures,0);assert.equal(r.status().recovery.refused,0);r.close();
});
test('close seals all circuits and is idempotent',()=>{
 const r=create(),a=r.open(10),b=r.open(10);trip(r,b,10);add(r,a);
 r.close();assert.equal(r.close(),false);assert.equal(a.status().circuit.state,'terminal');assert.equal(b.status().circuit.state,'terminal');
 assert.equal(r.status().recovery.trackedTickets,0);
});
test('invalid recovery bounds and getter inputs rejected',()=>{
 for(const patch of [{failureThreshold:0},{failureThreshold:MAX_FAILURE_THRESHOLD+1},{cooldownTicks:0},{cooldownTicks:MAX_COOLDOWN_TICKS+1},{maxTrips:0},{maxTrips:MAX_TRIPS+1},{extra:true}])assert.throws(()=>create(patch),refuse);
 const p={...policy};let called=false;Object.defineProperty(p,'maxTrips',{enumerable:true,get(){called=true;return 3;}});
 assert.throws(()=>createRecoverableFixtureRegistry(options,rate,qpolicy,p),refuse);assert.equal(called,false);
});
