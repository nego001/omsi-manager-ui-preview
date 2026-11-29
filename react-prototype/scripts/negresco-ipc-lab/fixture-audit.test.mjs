import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {createAuditedFixtureRegistry,verifyFixtureAudit,MAX_RETAINED_EVENTS,MAX_RECORDED_EVENTS} from './fixture-audit.mjs';
const refuse=/NEGRESCO_IPC_(AUDIT|RECOVERY|QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED/;
const options={scope:'synthetic-fixture',openedAt:10,ttlTicks:100,maxMessages:128,maxActive:4,maxIssued:8};
const rate={windowTicks:10,globalAttempts:100,globalBytes:100000,sessionAttempts:50,sessionBytes:50000};
const queue={maxPending:8,maxPendingBytes:32768,maxPerSession:4,maxTickets:100};
const recovery={failureThreshold:2,cooldownTicks:5,maxTrips:3};
const policy={retainedLimit:16,recordLimit:100};
const create=(p={},o={})=>createAuditedFixtureRegistry({...options,...o},rate,queue,recovery,{...policy,...p});
const wire=(a,n=1)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:a.sessionId,sequence:n,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})});
const add=(r,a,n=1)=>r.enqueue({sessionId:a.sessionId,frame:a.prepare(wire(a,n)),priority:'normal'},10);
const copy=r=>JSON.parse(JSON.stringify(r));
test('empty journal verifies with zero anchor and head',()=>{
 const r=create(),v=verifyFixtureAudit(r.audit());assert.equal(v.verifiedRecords,0);assert.equal(v.cryptographicallyAuthenticated,false);r.close();
});
test('successful lifecycle records metadata in strict order',()=>{
 const r=create(),a=r.open(10);add(r,a);r.drainOne(10);r.close();
 assert.deepEqual(r.audit().events.map(e=>e.action),['open','prepare','enqueue','drain','close']);
 assert.equal(r.audit().events[3].outcome,'completed');assert.equal(verifyFixtureAudit(r.audit()).verifiedRecords,5);
});
test('no raw session ID, request body or authentication tag retained',()=>{
 const r=create(),a=r.open(10),q=wire(a),f=a.prepare(q);r.enqueue({sessionId:a.sessionId,frame:f,priority:'normal'},10);r.drainOne(10);
 const dump=JSON.stringify(r.audit());for(const s of [a.sessionId,q,f,JSON.parse(f).tag,'requestWire','responseWire','secret','protocol.describe'])assert.ok(!dump.includes(s));
 assert.equal(r.audit().events[0].session,1);r.close();
});
test('unknown identifiers and malformed payloads are not echoed',()=>{
 const r=create(),id='a'.repeat(32);assert.throws(()=>r.enqueue({sessionId:id,frame:'SENSITIVE-MARKER',priority:'normal'},10),refuse);
 assert.equal(r.audit().events[0].outcome,'refused');assert.ok(!JSON.stringify(r.audit()).includes(id));assert.ok(!JSON.stringify(r.audit()).includes('SENSITIVE-MARKER'));r.close();
});
test('refused dispatch is distinct from completed and empty',()=>{
 const r=create(),a=r.open(10);r.enqueue({sessionId:a.sessionId,frame:'{}',priority:'normal'},10);r.drainOne(10);r.drainOne(10);
 assert.deepEqual(r.audit().events.filter(e=>e.action==='drain').map(e=>e.outcome),['refused','empty']);r.close();
});
test('cancel and revoke outcomes are tracked without frame retention',()=>{
 const r=create(),a=r.open(10),q=add(r,a);r.cancel(q.ticket,10);r.cancel(q.ticket,10);r.revoke(a.sessionId,10);r.revoke(a.sessionId,10);
 assert.deepEqual(r.audit().events.filter(e=>['cancel','revoke'].includes(e.action)).map(e=>e.outcome),['ok','no-change','ok','no-change']);r.close();
});
test('session labels are independent of random identifiers',()=>{
 const r=create(),a=r.open(10),b=r.open(10);assert.notEqual(a.sessionId,b.sessionId);
 assert.deepEqual(r.audit().events.map(e=>e.session),[1,2]);r.close();
});
test('rolling retention preserves predecessor anchor and exact sequence',()=>{
 const r=create({retainedLimit:3});for(let i=0;i<8;i++)r.drainOne(10);
 const a=r.audit();assert.equal(a.dropped,5);assert.deepEqual(a.events.map(e=>e.sequence),[6,7,8]);assert.equal(a.anchor,a.events[0].previous);assert.equal(verifyFixtureAudit(a).verifiedRecords,3);r.close();
});
test('snapshots are immutable and detached from future events',()=>{
 const r=create();r.drainOne(10);const a=r.audit();assert.ok(Object.isFrozen(a)&&Object.isFrozen(a.events)&&Object.isFrozen(a.events[0]));
 r.drainOne(10);assert.equal(a.total,1);assert.equal(verifyFixtureAudit(a).verifiedRecords,1);r.close();
});
test('tampered event metadata fails verification',()=>{
 const r=create();r.drainOne(10);const a=copy(r.audit());a.events[0].outcome='completed';assert.throws(()=>verifyFixtureAudit(a),refuse);r.close();
});
test('tampered digest and head fail verification',()=>{
 const r=create();r.drainOne(10);for(const key of ['digest','head']){const a=copy(r.audit());if(key==='digest')a.events[0].digest='f'.repeat(64);else a.head='f'.repeat(64);assert.throws(()=>verifyFixtureAudit(a),refuse);}r.close();
});
test('removed or reordered records fail verification',()=>{
 const r=create();r.drainOne(10);r.drainOne(11);
 const a=copy(r.audit());a.events.pop();assert.throws(()=>verifyFixtureAudit(a),refuse);
 const b=copy(r.audit());b.events.reverse();assert.throws(()=>verifyFixtureAudit(b),refuse);r.close();
});
test('forged authority and arbitrary event fields are denied',()=>{
 const r=create();r.drainOne(10);const a=copy(r.audit());a.operationsEnabled=true;assert.throws(()=>verifyFixtureAudit(a),refuse);
 const b=copy(r.audit());b.events[0].payload='private';assert.throws(()=>verifyFixtureAudit(b),refuse);r.close();
});
test('retention and sequence bookkeeping cannot be changed alone',()=>{
 const r=create({retainedLimit:2});for(let i=0;i<3;i++)r.drainOne(10);
 for(const patch of [{dropped:0},{total:4},{anchor:'0'.repeat(64)},{sealed:true}])assert.throws(()=>verifyFixtureAudit({...copy(r.audit()),...patch}),refuse);r.close();
});
test('clock rollback refusal records terminal state without regressing tick',()=>{
 const r=create(),a=r.open(10);r.advance(15);assert.throws(()=>r.advance(14),refuse);
 assert.equal(a.status().state,'clock-refused');const v=r.audit().events.at(-1);assert.equal(v.tick,15);assert.equal(v.registryState,'clock-refused');assert.equal(v.outcome,'refused');verifyFixtureAudit(r.audit());
});
test('audit lifetime cap seals registry and refuses subsequent operations',()=>{
 const r=create({retainedLimit:2,recordLimit:3}),a=r.open(10);r.drainOne(10);r.drainOne(10);
 assert.equal(r.audit().sealed,true);assert.equal(a.status().state,'closed');assert.throws(()=>r.open(10),refuse);assert.throws(()=>a.prepare(wire(a)),refuse);assert.equal(r.audit().total,3);verifyFixtureAudit(r.audit());
});
test('queue and recovery status remains separate from audit history',()=>{
 const r=create(),a=r.open(10);for(let i=0;i<2;i++){r.enqueue({sessionId:a.sessionId,frame:'{}',priority:'normal'},10);r.drainOne(10);}
 assert.equal(a.status().circuit.state,'open');assert.equal(r.status().recovery.refused,2);assert.equal(r.audit().events.filter(e=>e.outcome==='refused').length,2);r.close();
});
test('expiry is reflected in sanitized registry counters',()=>{
 const r=create({}, {ttlTicks:5}),a=r.open(10);r.advance(15);assert.equal(a.status().state,'expired');assert.equal(r.audit().events.at(-1).active,0);r.close();
});
test('accessor report and event fields are rejected without invocation',()=>{
 const r=create();r.drainOne(10);let called=false;const a=copy(r.audit());Object.defineProperty(a.events[0],'action',{enumerable:true,get(){called=true;return 'drain';}});assert.throws(()=>verifyFixtureAudit(a),refuse);assert.equal(called,false);r.close();
});
test('bounded ring under one thousand observations',()=>{
 const r=create({retainedLimit:8,recordLimit:1001});for(let i=0;i<1000;i++)r.drainOne(10);
 assert.equal(r.audit().events.length,8);assert.equal(r.audit().dropped,992);assert.equal(verifyFixtureAudit(r.audit()).total,1000);r.close();
});
test('invalid audit policy and getter options are rejected',()=>{
 for(const patch of [{retainedLimit:0},{retainedLimit:MAX_RETAINED_EVENTS+1},{recordLimit:MAX_RECORDED_EVENTS+1},{recordLimit:1},{extra:true}])assert.throws(()=>create(patch),refuse);
 const p={...policy};let called=false;Object.defineProperty(p,'retainedLimit',{enumerable:true,get(){called=true;return 16;}});
 assert.throws(()=>createAuditedFixtureRegistry(options,rate,queue,recovery,p),refuse);assert.equal(called,false);
});
