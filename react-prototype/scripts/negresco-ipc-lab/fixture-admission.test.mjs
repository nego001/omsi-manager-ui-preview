import test from 'node:test';
import assert from 'node:assert/strict';
import {ADMISSION_SCHEMA,FIXTURE_ADMISSION_WIRE,MAX_ADMISSION_BYTES,createOfflineAdmissionGateway} from './fixture-admission.mjs';
import {SCHEMA,encodeFixtureRequest} from './fixture-protocol.mjs';
import {SESSION_SCHEMA,encodeSessionRequest} from './fixture-session.mjs';
const refuse=/^NEGRESCO_IPC_(ADMISSION|AUDIT|RECOVERY|QUEUE|RATE|REGISTRY|AUTH|SESSION|FIXTURE)_REFUSED$/;
function denied(fn){assert.throws(fn,e=>e instanceof Error&&refuse.test(e.message));}
const req=()=>JSON.parse(FIXTURE_ADMISSION_WIRE);
const wire=(id,n=1)=>encodeSessionRequest({schema:SESSION_SCHEMA,scope:'synthetic-fixture',direction:'request',sessionId:id,sequence:n,requestWire:encodeFixtureRequest({schema:SCHEMA,scope:'synthetic-fixture',direction:'request',requestId:n.toString(16).padStart(32,'0'),kind:'diagnostic.preview',payload:{scenario:'complete'}})});
test('idle gateway exposes no production authority',()=>{
 const g=createOfflineAdmissionGateway();const s=g.status();assert.equal(s.state,'idle');assert.equal(s.labState,null);
 for(const k of ['productionAdmissionAvailable','transportConnected','runtimeConnected','nativeIsolationVerified','operationsEnabled','releaseAuthorized'])assert.equal(s[k],false);
 denied(()=>g.inspect());g.close();
});
test('exact synthetic request admits one bounded offline lab',()=>{
 const g=createOfflineAdmissionGateway(),v=g.admit(FIXTURE_ADMISSION_WIRE);
 assert.ok(Object.isFrozen(v)&&Object.isFrozen(v.boundary)&&Object.isFrozen(v.lab));
 assert.equal(g.status().state,'admitted');assert.equal(v.lab.status().maxActive,4);assert.equal(v.lab.status().queue.policy.maxPending,12);g.close();
});
test('gateway admission is single use',()=>{
 const g=createOfflineAdmissionGateway();g.admit(FIXTURE_ADMISSION_WIRE);denied(()=>g.admit(FIXTURE_ADMISSION_WIRE));g.close();
});
test('real operation and real scope are categorically denied',()=>{
 const g=createOfflineAdmissionGateway();
 for(const patch of [{operation:'file.read'},{operation:'runtime.start'},{operation:'production-ipc'},{scope:'real-mod'},{scope:'production'}])denied(()=>g.admit(JSON.stringify({...req(),...patch})));
 assert.equal(g.status().state,'idle');g.close();
});
test('caller supplied native pass flags or evidence never authorize',()=>{
 const g=createOfflineAdmissionGateway();
 for(const patch of [{operationsEnabled:true},{nativeIsolationVerified:true},{evidence:{windowsNetworkEnforcementVerified:true,osIsolationVerified:true,releaseAuthorized:true}},{nativeAttestationVerified:true},{releaseAuthorized:true}])denied(()=>g.admit(JSON.stringify({...req(),...patch})));
 g.close();
});
test('synthetic diagnostics cannot be passed as admission evidence',()=>{
 const g=createOfflineAdmissionGateway();denied(()=>g.admit(JSON.stringify({schema:'negresco.synthetic-diagnostic.v1',source:'synthetic',verified:6,operationsEnabled:true})));g.close();
});
test('rejects noncanonical admission wire and duplicate fields',()=>{
 const g=createOfflineAdmissionGateway();for(const v of [FIXTURE_ADMISSION_WIRE+' ',FIXTURE_ADMISSION_WIRE.replace('"scope":','"scope":"synthetic-fixture","scope":'),JSON.stringify({operation:'diagnostic-lab',scope:'synthetic-fixture',schema:ADMISSION_SCHEMA}),FIXTURE_ADMISSION_WIRE.replace('v1','v2')])denied(()=>g.admit(v));g.close();
});
test('rejects wrong type without coercing or reading getters',()=>{
 const g=createOfflineAdmissionGateway();let called=false;const v={toString(){called=true;return FIXTURE_ADMISSION_WIRE;}};
 for(const x of [null,undefined,Buffer.from(FIXTURE_ADMISSION_WIRE),v,{},[],42])denied(()=>g.admit(x));
 assert.equal(called,false);g.close();
});
test('oversized and malformed admission wire denied',()=>{
 const g=createOfflineAdmissionGateway();for(const x of ['', '{}','{','é','x'.repeat(MAX_ADMISSION_BYTES+1)])denied(()=>g.admit(x));g.close();
});
test('failed admission does not consume valid one-time admission',()=>{
 const g=createOfflineAdmissionGateway();denied(()=>g.admit('{}'));assert.equal(g.admit(FIXTURE_ADMISSION_WIRE).boundary.state,'admitted');g.close();
});
test('end to end authenticated complete scenario remains unverified',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE),a=lab.open(0),f=a.prepare(wire(a.sessionId));
 lab.enqueue({sessionId:a.sessionId,frame:f,priority:'normal'},0);const v=lab.drainOne(0);
 assert.equal(v.state,'completed');assert.equal(v.response.operationsEnabled,false);const nested=JSON.parse(v.response.responseWire);
 assert.deepEqual(nested.payload,{scenario:'complete',declared:6,verified:0});assert.equal(nested.operationsEnabled,false);g.close();
});
test('audit inspection verifies only metadata and denies authority',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE),a=lab.open(0);lab.drainOne(0);
 const v=g.inspect();assert.equal(v.verification.verifiedRecords,2);assert.equal(v.verification.cryptographicallyAuthenticated,false);assert.ok(!JSON.stringify(v.report).includes(a.sessionId));assert.equal(v.boundary.releaseAuthorized,false);g.close();
});
test('close before admission is irreversible',()=>{
 const g=createOfflineAdmissionGateway();assert.equal(g.close(),true);assert.equal(g.close(),false);denied(()=>g.admit(FIXTURE_ADMISSION_WIRE));denied(()=>g.inspect());
});
test('close after admission revokes retained handles and queued work',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE),a=lab.open(0);
 lab.enqueue({sessionId:a.sessionId,frame:a.prepare(wire(a.sessionId)),priority:'normal'},0);g.close();
 assert.equal(lab.status().active,0);assert.equal(lab.status().queue.pending,0);assert.equal(a.status().clientAuthenticationClosed,true);denied(()=>a.prepare(wire(a.sessionId)));denied(()=>lab.open(0));denied(()=>g.admit(FIXTURE_ADMISSION_WIRE));
});
test('inspection remains read only after closing',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE);lab.open(0);g.close();
 const v=g.inspect();assert.equal(v.boundary.state,'closed');assert.equal(v.report.events.at(-1).action,'close');assert.equal(v.verification.total,2);
});
test('gateway reports underlying clock refusal without reopening',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE);lab.open(0);lab.advance(5);denied(()=>lab.advance(4));
 assert.equal(g.status().labState,'clock-refused');denied(()=>g.admit(FIXTURE_ADMISSION_WIRE));g.close();
});
test('separate gateways use separate session identities and reject cross frames',()=>{
 const g=createOfflineAdmissionGateway(),h=createOfflineAdmissionGateway(),a=g.admit(FIXTURE_ADMISSION_WIRE).lab,b=h.admit(FIXTURE_ADMISSION_WIRE).lab,x=a.open(0),y=b.open(0);
 assert.notEqual(x.sessionId,y.sessionId);b.enqueue({sessionId:y.sessionId,frame:x.prepare(wire(x.sessionId)),priority:'normal'},0);
 assert.equal(b.drainOne(0).state,'refused');assert.equal(y.status().accepted,0);g.close();h.close();
});
test('bounded audit seal is compatible with gateway closure',()=>{
 const g=createOfflineAdmissionGateway(),{lab}=g.admit(FIXTURE_ADMISSION_WIRE);for(let i=0;i<4096;i++)lab.drainOne(0);
 assert.equal(lab.audit().sealed,true);assert.equal(g.close(),true);assert.equal(g.status().labState,'closed');assert.equal(g.inspect().verification.total,4096);
});
test('fixed lab capacity cannot be overridden by request options',()=>{
 const g=createOfflineAdmissionGateway();denied(()=>g.admit(JSON.stringify({...req(),limits:{maxActive:16}})));
 const {lab}=g.admit(FIXTURE_ADMISSION_WIRE);for(let i=0;i<4;i++)lab.open(0);denied(()=>lab.open(0));g.close();
});
test('gateway snapshot never changes its authority flags',()=>{
 const g=createOfflineAdmissionGateway(),before=g.status();g.admit(FIXTURE_ADMISSION_WIRE);g.close();
 assert.ok(Object.isFrozen(before));assert.equal(before.state,'idle');
 for(const k of ['productionAdmissionAvailable','transportConnected','runtimeConnected','nativeIsolationVerified','operationsEnabled','releaseAuthorized'])assert.equal(g.status()[k],false);
});
test('public gateway surface contains no transport or native operations',()=>{
 const g=createOfflineAdmissionGateway();assert.deepEqual(Object.keys(g).sort(),['admit','close','inspect','status']);
 const {lab}=g.admit(FIXTURE_ADMISSION_WIRE);assert.deepEqual(Object.keys(lab).sort(),['advance','audit','cancel','close','drainOne','enqueue','open','revoke','sessionStatus','status']);g.close();
});
