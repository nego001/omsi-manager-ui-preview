import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reconcileF408NativeReview as review} from './native-qualification-review.mjs';
const snapshot=()=>JSON.parse(readFileSync(new URL('../docs/evidence/F408A10-native-review-snapshot.json',import.meta.url),'utf8'));
const bad=/NEGRESCO_F408_NATIVE_REVIEW_REFUSED/;
test('actual retained A.9 observation records reconcile without native qualification',()=>{const r=review(snapshot());assert.equal(r.diagnosticTests.total,574);assert.equal(r.linux.reportedChecks,8);assert.equal(r.linux.recomputedObservationChecks.length,5);assert.equal(r.linux.reportedOnlyChecks.length,3);assert.equal(r.windows.pipePreconnectMarkerReported,true);assert.equal(r.nativeQualificationComplete,false);});
test('source revision or job identifier drift refused',()=>{for(const change of [s=>s.revision='a'.repeat(40),s=>s.windows.jobId++,s=>s.linux.runId++]){const s=snapshot();change(s);assert.throws(()=>review(s),bad);}});
test('missing diagnostic tests or original Windows failure cannot be erased',()=>{const s=snapshot();s.windowsOriginal.counts.fail=0;assert.throws(()=>review(s),bad);});
test('pipe watchdog cannot be promoted to explicit denial',()=>{const s=snapshot();s.windows.pipeProgress.explicitConnectDenialObserved=true;assert.throws(()=>review(s),bad);});
test('inconsistent original refusal or Linux observations refused',()=>{for(const change of [s=>s.linux.originalRefusal.commandLineShape='nonempty-arguments',s=>s.linux.threadGroup.observation.restrictedThreads=11,s=>s.linux.activity.observation.trialCategories[0]='workload-incomplete',s=>s.linux.workloads[0].category='iteration-cap-reached']){const s=snapshot();change(s);assert.throws(()=>review(s),bad);}});
test('review flags cannot grant permission',()=>{for(const change of [s=>s.linux.review.rendererIdentityCertified=true,s=>s.windows.pipeProgress.originalGatePassed=true,s=>s.linux.linkage.observation.operationsEnabled=true]){const s=snapshot();change(s);assert.throws(()=>review(s),bad);}});
test('deterministic frozen review with explicit limits',()=>{const r=review(snapshot());assert.deepEqual(r,review(snapshot()));assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.linux));for(const k of ['sourceAuthenticityVerified','ciProvenanceIndependentlyVerified','nativeIsolationVerified','productionAdmissionAvailable','transportConnected','realReadsPerformed','releaseAuthorized','operationsEnabled'])assert.equal(r[k],false);});

test('historical workloads must contain two own data records, not holes or accessors',()=>{
 let invoked=false;
 for(const change of [
  a=>{delete a[0];},
  a=>{delete a[1];},
  a=>{delete a[0];delete a[1];},
  a=>{const v=a[1];Object.defineProperty(a,'1',{enumerable:true,get(){invoked=true;return v;}});},
  a=>{a.extra=true;}
 ]){
  const s=snapshot();change(s.linux.workloads);
  assert.throws(()=>review(s),bad);
 }
 assert.equal(invoked,false);
});
test('historical replay rejects absent activity trial observations',()=>{
 const s=snapshot();delete s.linux.activity.observation.trialCategories[0];
 assert.throws(()=>review(s),bad);
});
