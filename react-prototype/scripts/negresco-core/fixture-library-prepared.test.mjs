import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWeightedFixtureLibrary,queryWeightedFixtureLibrary} from './fixture-library-query.mjs';
import {MODULES} from './snapshot.mjs';
const fixture=()=>({scope:'synthetic-fixture',sourceDigest:'a'.repeat(64),gate:'fixture-pass',observations:MODULES.map(moduleId=>({moduleId,ruleVersion:'1.0.0',sourceDigest:'a'.repeat(64),state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))});
const q={game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null};
test('prepared weighted index preserves query identity and does not retain mutable inputs',()=>{
 const input=fixture(),rows=[{input,occurrences:4}],prepared=prepareWeightedFixtureLibrary(rows);
 const first=prepared.query(q);assert.deepEqual(first,queryWeightedFixtureLibrary(rows,q));
 rows[0].occurrences=2;input.gate='fixture-refused';
 assert.deepEqual(prepared.query(q),first);
 assert.equal(prepared.query({...q,game:'ats'}).matchedCount,0);
 assert.ok(Object.isFrozen(prepared)&&Object.isFrozen(first.entries));
 assert.equal(first.operationsEnabled,false);
 assert.throws(()=>prepared.query({...q,expectedIndexDigest:'0'.repeat(64)}),/NEGRESCO_FIXTURE_LIBRARY_QUERY_REFUSED/);
});
