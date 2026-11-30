import test from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureLibraryIndex,createWeightedFixtureLibraryIndex as weighted} from './fixture-library-index.mjs';
import {queryFixtureLibrary,queryWeightedFixtureLibrary} from './fixture-library-query.mjs';
import {MODULES} from './snapshot.mjs';
const fixture=(sourceDigest='a'.repeat(64),ruleVersion='1.0.0')=>({scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({moduleId,ruleVersion,sourceDigest,state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))});
const q={game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null};
test('weighted index and query preserve exact legacy identity for equivalent occurrence sets',()=>{
 const a=fixture(),b=fixture('a'.repeat(64),'2.0.0'),c=fixture('b'.repeat(64));
 const expanded=[a,a,b,c,c,c],rows=[{input:a,occurrences:2},{input:b,occurrences:1},{input:c,occurrences:3}];
 assert.deepEqual(weighted(rows),createFixtureLibraryIndex(expanded));
 assert.deepEqual(queryWeightedFixtureLibrary(rows,q),queryFixtureLibrary(expanded,q));
 assert.deepEqual(weighted([...rows].reverse()),weighted(rows));
});
test('weighted index supports the full bounded storage capacity without expanding occurrences',()=>{
 const rows=Array.from({length:256},(_,i)=>({input:fixture(i.toString(16).padStart(64,'0')),occurrences:128}));
 const r=weighted(rows);
 assert.equal(r.inputCount,32768);assert.equal(r.uniqueSnapshotCount,256);assert.equal(r.duplicateOccurrenceCount,32512);
 assert.equal(r.sourceCount,256);assert.ok(r.entries.every(e=>e.occurrences===128));
 assert.equal(r.operationsEnabled,false);assert.equal(r.sourceAuthenticityVerified,false);
 assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.entries));
 const last=queryWeightedFixtureLibrary(rows,{...q,offset:224,expectedIndexDigest:r.indexDigest});
 assert.equal(last.returnedCount,32);assert.equal(last.nextOffset,null);
});
test('weighted index rejects malformed counts, duplicate identities, accessors and oversized inputs',()=>{
 const a=fixture(),bad=/NEGRESCO_FIXTURE_LIBRARY_REFUSED/;
 for(const occurrences of [0,129,-1,1.5,NaN,Infinity,'2',null])assert.throws(()=>weighted([{input:a,occurrences}]),bad);
 assert.throws(()=>weighted([{input:a,occurrences:1},{input:a,occurrences:2}]),bad);
 assert.throws(()=>weighted([{input:a,occurrences:1,snapshotId:'forged'}]),bad);
 assert.throws(()=>weighted(Array(257).fill({input:a,occurrences:1})),bad);
 let invoked=false;const row={input:a,get occurrences(){invoked=true;return 1;}};
 assert.throws(()=>weighted([row]),bad);assert.equal(invoked,false);
 assert.throws(()=>weighted([{input:{...a,scope:'real-mod'},occurrences:1}]),bad);
 assert.throws(()=>createFixtureLibraryIndex(Array(129).fill(a)),bad);
});
