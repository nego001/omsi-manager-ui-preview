import test from 'node:test';
import assert from 'node:assert/strict';
import {queryFixtureLibrary as search,MAX_FIXTURE_LIBRARY_PAGE} from './fixture-library-query.mjs';
import {MODULES} from './snapshot.mjs';
const fixture=(sourceDigest='a'.repeat(64),game='omsi')=>({scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest,state:'complete',
 evidence:moduleId==='definitions'?[{game,signal:'format-specific'}]:[]}))});
const query=p=>({game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null,...p});
const bad=/NEGRESCO_FIXTURE_LIBRARY_QUERY_REFUSED/;
test('library query intersects grouped game, status and digest-prefix filters',()=>{
 const a=fixture(),b=fixture('b'.repeat(64),'ats'),c=fixture('c'.repeat(64));c.gate='fixture-refused';
 const r=search([c,b,a],query({game:'omsi',status:'probable',sourcePrefix:'aaaaaaaa'}));
 assert.equal(r.matchedCount,1);assert.equal(r.sourceCount,3);assert.equal(r.entries[0].sourceDigest,a.sourceDigest);
 assert.equal(search([a,b,c],query({status:'blocked'})).matchedCount,1);
 assert.equal(search([a,b,c],query({game:'ets2'})).matchedCount,0);
});
test('divergent analysis groups never inherit a game filter from individual snapshots',()=>{
 const a=fixture(),b=fixture();b.gate='fixture-refused';
 assert.equal(search([a,b],query({game:'omsi'})).matchedCount,0);
 const r=search([a,b],query({status:'multiple-snapshots'}));assert.equal(r.matchedCount,1);assert.equal(r.entries[0].gameCandidate,null);
});
test('stable pages bind to recomputed index and refuse stale continuation',()=>{
 const a=fixture(),b=fixture('b'.repeat(64),'ats'),c=fixture('c'.repeat(64),'ets2');
 const first=search([c,b,a],query({limit:2}));assert.equal(first.returnedCount,2);assert.equal(first.nextOffset,2);
 const second=search([b,a,c],query({limit:2,offset:first.nextOffset,expectedIndexDigest:first.indexDigest}));
 assert.deepEqual(second.entries.map(e=>e.sourceDigest),[c.sourceDigest]);assert.equal(second.nextOffset,null);
 assert.throws(()=>search([a,b],query({offset:2,expectedIndexDigest:first.indexDigest})),bad);
 assert.throws(()=>search([a,b,c],query({offset:1})),bad);
});
test('query and results are deterministic, deeply immutable and deny-only',()=>{
 const a=fixture(),b=fixture('b'.repeat(64),'ats');
 const r=search([a,b],query());assert.deepEqual(search([b,a],query({expectedIndexDigest:r.indexDigest})),r);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.query)&&Object.isFrozen(r.entries)&&Object.isFrozen(r.entries[0].analyses));
 for(const k of ['filesystemOpened','realReadsPerformed','sourceAuthenticityVerified','nativeIsolationVerified','productionAdmissionAvailable','releaseAuthorized','operationsEnabled'])assert.equal(r[k],false);
 assert.notEqual(search([a,b],query({game:'omsi'})).queryDigest,r.queryDigest);
});
test('query rejects malformed filters, offsets, limits, extra fields and accessors',()=>{
 for(const p of [{game:'other'},{status:'installed'},{sourcePrefix:'abc'},{sourcePrefix:'A'.repeat(8)},{sourcePrefix:'../../path'},{offset:-1},{offset:1.5},{offset:129},{limit:0},{limit:MAX_FIXTURE_LIBRARY_PAGE+1},{expectedIndexDigest:'x'},{operationsEnabled:true}])assert.throws(()=>search([fixture()],query(p)),bad);
 let invoked=false;const q=query();Object.defineProperty(q,'game',{enumerable:true,get(){invoked=true;return 'omsi';}});
 assert.throws(()=>search([fixture()],q),bad);assert.equal(invoked,false);
});
test('empty result is valid, invalid inputs and out-of-range continuation refuse',()=>{
 const empty=search([],query());assert.equal(empty.returnedCount,0);assert.equal(empty.nextOffset,null);
 assert.throws(()=>search([],query({offset:1,expectedIndexDigest:empty.indexDigest})),bad);
 assert.throws(()=>search([{...fixture(),scope:'real-mod'}],query()),bad);
 const a=fixture(),r=search([a],query());assert.equal(search([a],query({offset:1,expectedIndexDigest:r.indexDigest})).returnedCount,0);
});
