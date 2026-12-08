import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureLibraryIndex as index,MAX_LIBRARY_FIXTURES} from './fixture-library-index.mjs';
import {MODULES} from './snapshot.mjs';
const fixture=(sourceDigest='a'.repeat(64),game='omsi')=>({scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',
 evidence:moduleId==='definitions'?[{game,signal:'format-specific'}]:[]}))});
const bad=/NEGRESCO_FIXTURE_LIBRARY_REFUSED/;
test('fixture library deduplicates equivalent recomputed snapshots and retains multiplicity',()=>{
 const a=fixture(),b=fixture();b.observations.reverse();
 const r=index([a,b,fixture('b'.repeat(64),'ats')]);
 assert.equal(r.inputCount,3);assert.equal(r.sourceCount,2);assert.equal(r.uniqueSnapshotCount,2);
 assert.equal(r.duplicateOccurrenceCount,1);assert.equal(r.entries[0].occurrences,2);
 assert.equal(r.entries[0].gameCandidate,'omsi');assert.equal(r.entries[1].gameCandidate,'ats');
});
test('same declared source with different analyses is retained without electing a winner',()=>{
 const a=fixture(),b=fixture();b.gate='fixture-refused';
 const r=index([a,b,a]);const e=r.entries[0];
 assert.equal(r.multipleSnapshotSourceCount,1);assert.equal(e.analysisCount,2);
 assert.equal(e.status,'multiple-snapshots');assert.equal(e.gameCandidate,null);
 assert.deepEqual(e.analyses.map(a=>a.status).sort(),['blocked','probable']);
 assert.equal(e.compatibility,'unknown');assert.equal(e.installation,'not-verified');
});
test('library identity is deterministic across input and observation ordering',()=>{
 const a=fixture(),b=fixture('b'.repeat(64),'ets2'),c=fixture();c.observations[0].ruleVersion='2.0.0';
 const first=index([a,b,c,a]);a.observations.reverse();
 assert.deepEqual(index([c,a,b,a]),first);
 assert.notEqual(index([a,b,c]).indexDigest,first.indexDigest);
});
test('fixture index is immutable and never contains operation authority or input references',()=>{
 const a=fixture(),r=index([a]);a.observations[2].evidence[0].game='ats';
 assert.equal(r.entries[0].gameCandidate,'omsi');
 for(const k of ['filesystemOpened','realReadsPerformed','sourceAuthenticityVerified','productionAdmissionAvailable','nativeIsolationVerified','releaseAuthorized','operationsEnabled'])assert.equal(r[k],false);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.entries)&&Object.isFrozen(r.entries[0])&&Object.isFrozen(r.entries[0].analyses)&&Object.isFrozen(r.entries[0].analyses[0]));
 assert.throws(()=>{r.entries[0].analyses[0].status='probable';},TypeError);
});
test('fixture index rejects sparse decorated accessor and over-budget arrays',()=>{
 const hole=new Array(1),decorated=[fixture()];decorated.extra=true;
 let invoked=false;const getter=[fixture()];Object.defineProperty(getter,'0',{enumerable:true,get(){invoked=true;return fixture();}});
 for(const a of [hole,decorated,getter,Array(MAX_LIBRARY_FIXTURES+1).fill(fixture()),null])assert.throws(()=>index(a),bad);
 assert.equal(invoked,false);
});
test('fixture index rejects forged IDs and real input rather than accepting partial batch',()=>{
 for(const a of [{...fixture(),snapshotId:'c'.repeat(64)},{...fixture(),scope:'real-mod'},{...fixture(),operationsEnabled:true}])assert.throws(()=>index([fixture(),a]),bad);
 const empty=index([]);assert.equal(empty.sourceCount,0);assert.equal(empty.uniqueSnapshotCount,0);assert.equal(empty.operationsEnabled,false);
});
