import test from 'node:test';
import assert from 'node:assert/strict';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
import {MAX_PENDING,MAX_PENDING_BYTES,MAX_TICKETS,createQueuedFixtureRegistry} from './fixture-queue.mjs';
const refuse=/NEGRESCO_IPC_(QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED/;
const options={scope:'synthetic-fixture',openedAt:10,ttlTicks:100,maxMessages:128,maxActive:4,maxIssued:8};
const rate={windowTicks:10,globalAttempts:100,globalBytes:100000,sessionAttempts:50,sessionBytes:50000};
const policy={maxPending:8,maxPendingBytes:32768,maxPerSession:4,maxTickets:100};
const create=(p={},r={},o={})=>createQueuedFixtureRegistry({...options,...o},{...rate,...r},{...policy,...p});
const frame=(a,n=1)=>a.prepare(encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:a.sessionId,sequence:n,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'protocol.describe',payload:{}})}));
const add=(r,a,n=1,priority='normal',tick=10)=>r.enqueue({sessionId:a.sessionId,frame:frame(a,n),priority},tick);
test('enqueue accounts for bytes and drain performs authenticated exchange',()=>{
 const r=create(),a=r.open(10),f=frame(a),q=r.enqueue({sessionId:a.sessionId,frame:f,priority:'normal'},10);
 assert.equal(r.status().queue.bytes,f.length);assert.equal(a.status().accepted,0);
 const v=r.drainOne(10);assert.equal(v.ticket,q.ticket);assert.equal(v.state,'completed');assert.equal(v.response.sequence,1);
 assert.equal(v.operationsEnabled,false);assert.equal(v.runtimeConnected,false);assert.equal(r.status().queue.pending,0);assert.equal(r.status().queue.bytes,0);r.close();
});
test('empty queue returns null without processing',()=>{const r=create();assert.equal(r.drainOne(10),null);r.close();});
test('round robin distributes equal-priority work among sessions',()=>{
 const r=create(),a=r.open(10),b=r.open(10);add(r,a,1);add(r,a,2);add(r,b,1);add(r,b,2);
 assert.deepEqual(Array.from({length:4},()=>r.drainOne(10).sessionId),[a.sessionId,b.sessionId,a.sessionId,b.sessionId]);r.close();
});
test('high priority cannot reorder one session',()=>{
 const r=create(),a=r.open(10);const first=add(r,a,1),second=add(r,a,2,'high');
 assert.equal(r.drainOne(10).ticket,first.ticket);assert.equal(r.drainOne(10).ticket,second.ticket);r.close();
});
test('normal session gets a turn after two high priority dispatches',()=>{
 const r=create(),a=r.open(10),b=r.open(10);add(r,b,1);for(let i=1;i<=3;i++)add(r,a,i,'high');
 assert.deepEqual(Array.from({length:4},()=>r.drainOne(10).sessionId),[a.sessionId,a.sessionId,b.sessionId,a.sessionId]);r.close();
});
test('global capacity refuses new work without evicting queued messages',()=>{
 const r=create({maxPending:2,maxPerSession:2}),a=r.open(10),b=r.open(10);add(r,a,1);add(r,b,1);
 assert.throws(()=>add(r,a,2),refuse);assert.equal(r.status().queue.pending,2);assert.equal(r.status().queue.issued,2);r.close();
});
test('per-session capacity leaves space for another session',()=>{
 const r=create({maxPerSession:1}),a=r.open(10),b=r.open(10);add(r,a);assert.throws(()=>add(r,a,2),refuse);add(r,b);
 assert.equal(r.status().queue.pending,2);r.close();
});
test('byte capacity rejects before retaining a frame',()=>{
 const r=create({maxPendingBytes:1}),a=r.open(10);assert.throws(()=>add(r,a),refuse);assert.equal(r.status().queue.bytes,0);r.close();
});
test('cancelling releases bytes without accepting a sequence',()=>{
 const r=create(),a=r.open(10),q=add(r,a);assert.equal(r.cancel(q.ticket,10),true);assert.equal(r.cancel(q.ticket,10),false);
 assert.equal(r.status().queue.bytes,0);assert.equal(a.status().accepted,0);add(r,a);assert.equal(r.drainOne(10).state,'completed');r.close();
});
test('cancellation does not silently renumber authenticated messages',()=>{
 const r=create(),a=r.open(10),q=add(r,a,1);add(r,a,2);r.cancel(q.ticket,10);
 assert.equal(r.drainOne(10).state,'refused');assert.equal(a.status().accepted,0);r.close();
});
test('cancelled ticket IDs are never reused within the queue lifetime',()=>{
 const r=create({maxPending:1,maxPerSession:1,maxTickets:2}),a=r.open(10),q=add(r,a);r.cancel(q.ticket,10);
 const b=add(r,a);assert.equal(b.ticket,2);r.cancel(b.ticket,10);assert.throws(()=>add(r,a),refuse);r.close();
});
test('revocation purges queued frames for that session only',()=>{
 const r=create(),a=r.open(10),b=r.open(10);add(r,a,1);add(r,a,2);add(r,b);
 r.revoke(a.sessionId,10);assert.equal(r.status().queue.pending,1);assert.equal(r.status().queue.discarded,2);assert.equal(r.drainOne(10).sessionId,b.sessionId);r.close();
});
test('expired sessions purge queued work before dispatch',()=>{
 const r=create({}, {},{ttlTicks:5}),a=r.open(10);add(r,a);assert.equal(r.drainOne(15),null);
 assert.equal(r.status().queue.discarded,1);assert.equal(a.status().state,'expired');r.close();
});
test('session exhaustion discards remaining jobs after final response',()=>{
 const r=create({}, {},{maxMessages:1}),a=r.open(10);add(r,a,1);add(r,a,2);
 assert.equal(r.drainOne(10).state,'completed');assert.equal(r.status().queue.pending,0);assert.equal(r.status().queue.discarded,1);r.close();
});
test('logical clock rollback seals registry and purges all queued work',()=>{
 const r=create(),a=r.open(10);add(r,a,1,'normal',11);assert.throws(()=>r.drainOne(10),refuse);
 assert.equal(r.status().state,'clock-refused');assert.equal(r.status().queue.pending,0);assert.equal(r.status().queue.bytes,0);r.close();
});
test('close purges all queues and refuses new dispatch',()=>{
 const r=create(),a=r.open(10);add(r,a);assert.equal(r.close(),true);assert.equal(r.close(),false);
 assert.equal(r.status().queue.pending,0);assert.throws(()=>r.drainOne(10),refuse);
});
test('rate admission is still enforced at dispatch',()=>{
 const r=create({}, {sessionAttempts:1}),a=r.open(10);add(r,a,1);add(r,a,2);
 assert.equal(r.drainOne(10).state,'completed');const denied=r.drainOne(10);assert.equal(denied.state,'refused');assert.equal(denied.response,null);
 assert.equal(a.status().accepted,1);r.close();
});
test('malformed authenticated frame is refused at dispatch',()=>{
 const r=create(),a=r.open(10);r.enqueue({sessionId:a.sessionId,frame:'{}',priority:'normal'},10);
 assert.equal(r.drainOne(10).state,'refused');assert.equal(a.status().accepted,0);r.close();
});
test('rejects invalid IDs, frames and priorities before retention',()=>{
 const r=create(),a=r.open(10),valid={sessionId:a.sessionId,frame:frame(a),priority:'normal'};
 for(const patch of [{sessionId:'x'},{sessionId:'0'.repeat(32)},{frame:{}},{frame:''},{frame:'é'},{frame:'x'.repeat(4097)},{priority:'urgent'},{extra:true}])assert.throws(()=>r.enqueue({...valid,...patch},10),refuse);
 assert.equal(r.status().queue.issued,0);r.close();
});
test('bounded saturation retains no extra jobs across 1000 offers',()=>{
 const r=create({maxPending:4,maxPerSession:2}),a=r.open(10),b=r.open(10);const f=frame(a),g=frame(b);
 for(let i=0;i<1000;i++){const c=i%2?a:b;try{r.enqueue({sessionId:c.sessionId,frame:i%2?f:g,priority:'normal'},10);}catch(e){assert.match(e.message,refuse);}}
 assert.equal(r.status().queue.pending,4);assert.equal(r.status().queue.issued,4);
 assert.equal(r.status().queue.bytes,2*(f.length+g.length));r.close();
});
test('policy rejects invalid bounds and accessor inputs',()=>{
 for(const patch of [{maxPending:0},{maxPending:MAX_PENDING+1},{maxPendingBytes:MAX_PENDING_BYTES+1},{maxPerSession:9},{maxTickets:MAX_TICKETS+1},{maxTickets:1},{extra:true}])assert.throws(()=>create(patch),refuse);
 const p={...policy};let called=false;Object.defineProperty(p,'maxPending',{enumerable:true,get(){called=true;return 8;}});
 assert.throws(()=>createQueuedFixtureRegistry(options,rate,p),refuse);assert.equal(called,false);
});
