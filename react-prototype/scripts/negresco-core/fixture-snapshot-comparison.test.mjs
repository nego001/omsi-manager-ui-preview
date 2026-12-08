import test from 'node:test';
import assert from 'node:assert/strict';
import {compareFixtureSnapshots as compare} from './fixture-snapshot-comparison.mjs';
import {MODULES} from './snapshot.mjs';
const fixture=(sourceDigest='a'.repeat(64))=>({scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))});
const bad=/NEGRESCO_FIXTURE_SNAPSHOT_COMPARISON_REFUSED/;
test('snapshot comparison is deterministic for equivalent reordered observations',()=>{
 const a=fixture(),b=fixture();b.observations.reverse();const r=compare(a,b);
 assert.equal(r.identical,true);assert.equal(r.changedModuleCount,0);assert.ok(r.modules.every(m=>m.change==='unchanged'));
 assert.deepEqual(compare(b,a),r);
});
test('snapshot comparison distinguishes rule changes, state changes and evidence changes',()=>{
 const a=fixture(),b=fixture();b.observations[0].ruleVersion='2.0.0';b.observations[1].state='incomplete';
 b.observations[2].evidence=[{game:'ats',signal:'declared'}];
 const r=compare(a,b);assert.equal(r.changedModuleCount,3);assert.equal(r.modules[0].ruleChanged,true);
 assert.equal(r.modules[1].stateChanged,true);assert.deepEqual(r.modules[2].evidenceAdded,[{game:'ats',signal:'declared'}]);
 assert.deepEqual(r.modules[2].evidenceRemoved,[{game:'omsi',signal:'format-specific'}]);
 assert.equal(r.afterStatus,'incomplete');assert.equal(r.afterCandidate,null);
});
test('snapshot comparison detects gate-only divergence without selecting winner',()=>{
 const a=fixture(),b=fixture();b.gate='fixture-refused';const r=compare(a,b);
 assert.equal(r.identical,false);assert.equal(r.gateChanged,true);assert.equal(r.changedModuleCount,0);
 assert.equal(r.beforeStatus,'probable');assert.equal(r.afterStatus,'blocked');assert.equal(r.afterCandidate,null);
 assert.equal(r.operationsEnabled,false);
});
test('missing modules are directional and not treated as unchanged',()=>{
 const a=fixture(),b=fixture();a.observations.pop();b.observations.shift();
 const r=compare(a,b);assert.equal(r.modules[0].change,'removed');assert.equal(r.modules.at(-1).change,'added');
 const reverse=compare(b,a);assert.equal(reverse.modules[0].change,'added');assert.notEqual(reverse.comparisonDigest,r.comparisonDigest);
 const c=fixture();c.observations.shift();assert.equal(compare(b,c).modules[0].change,'absent');
});
test('snapshot comparison rejects cross-source or forged or real inputs',()=>{
 for(const b of [fixture('b'.repeat(64)),{...fixture(),scope:'real-mod'},{...fixture(),snapshotId:'x'},{...fixture(),operationsEnabled:true}])assert.throws(()=>compare(fixture(),b),bad);
});
test('snapshot comparison is deeply immutable and non-authorizing',()=>{
 const a=fixture(),b=fixture();b.observations[2].evidence=[];const r=compare(a,b);
 a.observations[2].evidence[0].game='ats';
 assert.equal(r.modules[2].evidenceRemoved[0].game,'omsi');
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.modules)&&Object.isFrozen(r.modules[2].evidenceRemoved[0]));
 for(const k of ['sourceAuthenticityVerified','realReadsPerformed','filesystemOpened','productionAdmissionAvailable','nativeIsolationVerified','releaseAuthorized','operationsEnabled'])assert.equal(r[k],false);
 assert.equal(r.compatibility,'unknown');
});
