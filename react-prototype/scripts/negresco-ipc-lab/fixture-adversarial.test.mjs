import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest,decodeFixtureRequest,simulateFixtureExchange,verifyFixtureResponse} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest,decodeSessionRequest} from './fixture-session.mjs';
import {createFixtureAuthenticator,createAuthenticatedFixtureSession} from './fixture-auth.mjs';
import {createAuditedFixtureRegistry,verifyFixtureAudit} from './fixture-audit.mjs';
import {seededFixtureRandom,truncatedFixtureWires,alteredFixtureTags} from './fixture-adversarial.mjs';
const refuse=/^NEGRESCO_IPC_(AUDIT|RECOVERY|QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED$/;
const id='ab'.repeat(16),key=Buffer.alloc(32,7);
const raw=(n=1)=>encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'diagnostic.preview',payload:{scenario:'complete'}});
const wire=(sessionId=id,n=1)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId,sequence:n,requestWire:raw(n)});
const auth=role=>createFixtureAuthenticator({scope:'synthetic-fixture',sessionId:id,secret:key,role});
const create=()=>createAuditedFixtureRegistry(
 {scope:'synthetic-fixture',openedAt:0,ttlTicks:60000,maxMessages:128,maxActive:4,maxIssued:32},
 {windowTicks:10,globalAttempts:32,globalBytes:65536,sessionAttempts:8,sessionBytes:16384},
 {maxPending:12,maxPendingBytes:49152,maxPerSession:4,maxTickets:1024},
 {failureThreshold:3,cooldownTicks:5,maxTrips:3},{retainedLimit:32,recordLimit:4096});
function denied(fn){assert.throws(fn,e=>e instanceof Error&&refuse.test(e.message));}
test('all strict prefixes of canonical protocol request are rejected',()=>{
 let count=0;for(const v of truncatedFixtureWires(raw())){denied(()=>decodeFixtureRequest(v));count++;}assert.equal(count,raw().length);
});
test('all strict prefixes of canonical session request are rejected',()=>{
 const q=wire();let count=0;for(const v of truncatedFixtureWires(q)){denied(()=>decodeSessionRequest(v));count++;}assert.equal(count,q.length);
});
test('all strict prefixes of authenticated request are rejected',()=>{
 const c=auth('client'),s=auth('server'),f=c.sign(wire());
 let count=0;for(const v of truncatedFixtureWires(f)){denied(()=>s.verify(v));count++;}assert.equal(count,f.length);c.close();s.close();
});
test('all 960 one-nibble HMAC substitutions fail verification',()=>{
 const c=auth('client'),s=auth('server'),f=c.sign(wire());
 let count=0;for(const v of alteredFixtureTags(f)){denied(()=>s.verify(v));count++;}assert.equal(count,960);assert.equal(s.verify(f),wire());c.close();s.close();
});
test('canonical message rejects inserted control characters at every position',()=>{
 const q=raw();for(let i=0;i<=q.length;i++)denied(()=>decodeFixtureRequest(q.slice(0,i)+'\n'+q.slice(i)));
});
test('canonical request rejects appended bytes over a bounded ASCII alphabet',()=>{
 const q=raw();for(let code=32;code<=126;code++)denied(()=>decodeFixtureRequest(q+String.fromCharCode(code)));
});
test('seeded random invalid ASCII suffixes reject without altering valid baseline',()=>{
 const rng=seededFixtureRandom(0x12345678),q=raw();
 for(let i=0;i<256;i++){let suffix='';for(let j=0,n=1+rng(24);j<n;j++)suffix+=String.fromCharCode(32+rng(95));denied(()=>decodeFixtureRequest(q+suffix));}
 assert.equal(verifyFixtureResponse(q,simulateFixtureExchange(q)).payload.verified,0);
});
test('tampered response authority never verifies',()=>{
 const q=raw(),r=simulateFixtureExchange(q);
 for(const flag of ['operationsEnabled','nativeIsolationVerified','runtimeConnected'])denied(()=>verifyFixtureResponse(q,r.replace('"'+flag+'":false','"'+flag+'":true')));
});
test('random generator is repeatable and rejects invalid ranges and seeds',()=>{
 const a=seededFixtureRandom(17),b=seededFixtureRandom(17);
 assert.deepEqual(Array.from({length:256},()=>a(37)),Array.from({length:256},()=>b(37)));
 for(const x of [0,-1,NaN,0x100000000])assert.throws(()=>seededFixtureRandom(x),/FUZZ_SEED_REFUSED/);
 for(const x of [0,-1,NaN,0x100000001])assert.throws(()=>a(x),/FUZZ_RANGE_REFUSED/);
});
test('authenticated session preserves state across 960 corrupted tags',()=>{
 const c=auth('client'),s=createAuthenticatedFixtureSession({scope:'synthetic-fixture',sessionId:id,openedAt:0,ttlTicks:100,maxMessages:2},key),f=c.sign(wire());
 for(const v of alteredFixtureTags(f))denied(()=>s.exchange(v,0));
 assert.equal(s.status().accepted,0);assert.equal(s.status().state,'open');s.exchange(f,1);assert.equal(s.status().accepted,1);c.close();s.close();
});
function invariant(r,handles){
 const s=r.status(),q=s.queue,a=r.audit();
 assert.equal(s.operationsEnabled,false);assert.equal(s.runtimeConnected,false);assert.equal(s.nativeIsolationVerified,false);
 assert.ok(s.active<=4&&s.issued<=32&&q.pending<=12&&q.bytes<=49152&&q.issued<=1024);
 assert.equal(s.active+s.retired,s.issued);assert.equal(q.issued,q.pending+q.dispatched+q.cancelled+q.discarded);
 assert.equal(s.recovery.trackedTickets,q.pending);assert.equal(s.recovery.completed+s.recovery.refused,q.dispatched);
 assert.ok(s.global.attempts<=32&&s.global.bytes<=65536);
 assert.ok(a.events.length<=32&&a.total<=4096);assert.equal(verifyFixtureAudit(a).total,a.total);
 for(const h of handles){const v=h.status();assert.equal(v.operationsEnabled,false);assert.ok(v.accepted<=128&&v.budget.attempts<=8&&v.budget.bytes<=16384);if(v.state!=='open'){assert.equal(v.clientAuthenticationClosed,true);assert.equal(v.circuit.state,'terminal');}}
}
for(const seed of [1,7,42,99,31337,65535,0x12345678,0xffffffff]){
 test('seeded full-stack state transitions '+seed,()=>{
  const rng=seededFixtureRandom(seed),r=create(),handles=[],tickets=[];let tick=0;
  for(let step=0;step<200;step++){
   tick+=rng(3);
   const h=handles.length?handles[rng(handles.length)]:null;
   const op=rng(8);
   try{
    if(op===0||!h)handles.push(r.open(tick));
    else if(op===1||op===2){
     const n=h.status().accepted+1;
     const f=op===1?h.prepare(wire(h.sessionId,n)):'{}';
     const q=r.enqueue({sessionId:h.sessionId,frame:f,priority:rng(2)?'high':'normal'},tick);tickets.push(q.ticket);
    }else if(op===3||op===4){const v=r.drainOne(tick);if(v){assert.equal(v.operationsEnabled,false);assert.equal(v.runtimeConnected,false);assert.equal(v.retryAutomatically,false);if(v.state==='refused')assert.equal(v.response,null);}}
    else if(op===5)r.cancel(tickets.length?tickets[rng(tickets.length)]:1,tick);
    else if(op===6)r.revoke(h.sessionId,tick);
    else r.advance(tick);
   }catch(e){assert.ok(e instanceof Error&&refuse.test(e.message),'unexpected exception: '+e);}
   invariant(r,handles);
  }
  r.close();invariant(r,handles);assert.equal(r.status().queue.pending,0);assert.equal(r.status().active,0);
 });
}
test('full-stack audit never exposes captured frame or raw session label',()=>{
 const r=create(),a=r.open(0),f=a.prepare(wire(a.sessionId));r.enqueue({sessionId:a.sessionId,frame:f,priority:'normal'},0);r.drainOne(0);
 const dump=JSON.stringify(r.audit());for(const v of [a.sessionId,f,JSON.parse(f).tag,'requestWire','responseWire'])assert.ok(!dump.includes(v));r.close();
});
test('bounded generator rejects non-string or oversized prefix corpus',()=>{
 for(const v of [null,{},'x'.repeat(4097)])assert.throws(()=>[...truncatedFixtureWires(v)],/FUZZ_WIRE_REFUSED/);
});
test('terminal registry cannot be revived by later logical time',()=>{
 const r=create(),h=r.open(0);r.advance(10);denied(()=>r.advance(9));denied(()=>r.open(11));assert.equal(h.status().state,'clock-refused');invariant(r,[h]);
});
