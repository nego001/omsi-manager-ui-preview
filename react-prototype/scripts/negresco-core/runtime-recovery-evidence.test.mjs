import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createFixtureProcessSupervisor as create} from './runtime-fixture-supervisor.mjs';
import {validateFixtureRecoveryEvidence as validate} from './runtime-recovery-evidence.mjs';
const refuse=/CORE_RECOVERY_EVIDENCE_REFUSED/;
const request={scope:'synthetic-fixture',scenario:'clean-reference'};
const clone=x=>JSON.parse(JSON.stringify(x));
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function reseal(x){
 const {diagnosticDigest,...body}=x;
 return {...body,diagnosticDigest:hash(body)};
}
const initial=()=>clone(create().diagnostics());
function terminal(sequence,reason,failures,quarantine=false,close=true){
 return {sequence,outcome:reason===null?'fixture-worker-report':'fixture-worker-failed',reason,
  closeObservedAtOutcome:close,cleanupPendingAtOutcome:quarantine&&!close,
  consecutiveFailures:failures,circuitOpen:failures===3,quarantined:quarantine};
}
function snapshot(history,extra={}){
 const x=initial(),last=history.at(-1);
 return reseal({...x,acceptedJobs:history.length,history,
  consecutiveFailures:last?.consecutiveFailures??0,circuitOpen:last?.circuitOpen??false,
  quarantined:last?.quarantined??false,cleanupPending:last?.cleanupPendingAtOutcome??false,...extra});
}
test('recovery evidence validates actual settled snapshots and refuses active snapshots',async()=>{
 const s=create();
 const empty=validate(s.diagnostics());
 assert.equal(empty.contractValidated,true);assert.equal(empty.noPendingCleanup,true);
 const p=s.analyze(request);
 assert.throws(()=>validate(s.diagnostics()),refuse);
 assert.equal(s.cancel(s.status().activeJobId),true);assert.equal((await p).reason,'cancelled');
 assert.equal((await s.analyze(request)).state,'fixture-worker-report');
 const source=s.diagnostics(),e=validate(source);
 assert.deepEqual(e.snapshot,source);assert.equal(e.snapshot.history.length,2);
 assert.equal(e.decision,'deny-real-access');
 for(const k of ['nativeAttestationVerified','independentCiVerification','readerIntegrated','persistentAuditVerified','osIsolationVerified','operationsEnabled','realReadsPerformed','releaseAuthorized'])assert.equal(e[k],false);
 assert.ok(Object.isFrozen(e)&&Object.isFrozen(e.snapshot)&&Object.isFrozen(e.snapshot.history)&&Object.isFrozen(e.snapshot.history[0])&&Object.isFrozen(e.snapshot.lateClosureSequences));
 const {evidenceDigest,...body}=e;assert.equal(evidenceDigest,hash(body));
 assert.deepEqual(e,validate(source));
 s.dispose();assert.equal(validate(s.diagnostics()).snapshot.closed,true);
});
test('recovery evidence checks failure streak, neutral cancellation, success reset and circuit latch',()=>{
 const history=[terminal(1,'timeout',1),terminal(2,'cancelled',1),terminal(3,null,0),terminal(4,'invalid-report',1),terminal(5,'worker-exit',2),terminal(6,'timeout',3)];
 const valid=snapshot(history);
 assert.equal(validate(valid).snapshot.circuitOpen,true);
 const extra=history.concat(terminal(7,null,0));
 assert.throws(()=>validate(snapshot(extra)),refuse);
 for(const patch of [{acceptedJobs:7},{consecutiveFailures:2},{circuitOpen:false},{quarantined:true},{closed:true,cleanupPending:true}]){
  assert.throws(()=>validate(reseal({...valid,...patch})),refuse);
 }
 const changed=clone(valid);changed.history[1].consecutiveFailures=0;
 assert.throws(()=>validate(reseal(changed)),refuse);
 const bad=clone(valid);bad.history[2].sequence=2;
 assert.throws(()=>validate(reseal(bad)),refuse);
});
test('recovery evidence distinguishes pending quarantine, late closure and already-observed late close',()=>{
 const history=[terminal(1,'termination-unconfirmed',1,true,false)];
 const pending=snapshot(history);
 assert.equal(validate(pending).noPendingCleanup,false);
 assert.throws(()=>validate(reseal({...pending,closed:true})),refuse);
 assert.throws(()=>validate(reseal({...pending,cleanupPending:false})),refuse);
 const late=reseal({...pending,cleanupPending:false,lateClosureSequences:[1]});
 assert.equal(validate(late).noPendingCleanup,true);
 assert.equal(validate(late).snapshot.quarantined,true);
 assert.equal(validate(reseal({...late,closed:true})).snapshot.closed,true);
 assert.throws(()=>validate(reseal({...late,quarantined:false})),refuse);
 assert.throws(()=>validate(reseal({...late,lateClosureSequences:[1,1]})),refuse);
 assert.throws(()=>validate(reseal({...late,lateClosureSequences:[2]})),refuse);
 assert.throws(()=>validate(snapshot(history.concat(terminal(2,null,0)))),refuse);
 assert.equal(validate(snapshot([terminal(1,'termination-unconfirmed',1,true,true)])).noPendingCleanup,true);
 assert.throws(()=>validate(snapshot([terminal(1,'termination-unconfirmed',1,true,true)],{lateClosureSequences:[1]})),refuse);
 assert.throws(()=>validate(snapshot([terminal(1,'cancelled',0)],{lateClosureSequences:[1]})),refuse);
});
test('recovery evidence refuses tampering, unknown fields, getters and sparse history',()=>{
 const x=snapshot([terminal(1,'spawn-failed',1,false,false)]);
 assert.equal(validate(x).snapshot.history[0].reason,'spawn-failed');
 assert.throws(()=>validate({...x,diagnosticDigest:'0'.repeat(64)}),refuse);
 for(const patch of [{operationsEnabled:true},{persistentAuditVerified:true},{unknown:true},{acceptedJobs:9}]){
  assert.throws(()=>validate(reseal({...x,...patch})),refuse);
 }
 const bad=clone(x);bad.history[0].reason='arbitrary-path';assert.throws(()=>validate(reseal(bad)),refuse);
 const sparse=clone(x);delete sparse.history[0];assert.throws(()=>validate(reseal(sparse)),refuse);
 const malformed=clone(x);malformed.history[0].closeObservedAtOutcome=true;assert.throws(()=>validate(reseal(malformed)),refuse);
 let invoked=false;const getter=clone(x);Object.defineProperty(getter.history[0],'reason',{enumerable:true,get(){invoked=true;return 'spawn-failed';}});
 assert.throws(()=>validate(getter),refuse);assert.equal(invoked,false);
});
