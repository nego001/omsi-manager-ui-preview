import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFixtureLibraryPreview} from '../fixture-library-preview.mjs';
test('build preview uses actual core query views with no operational authority',()=>{
 const r=buildFixtureLibraryPreview();assert.equal(r.scope,'synthetic-fixture');assert.equal(r.operationsEnabled,false);
 assert.equal(Object.keys(r.views).length,28);assert.equal(r.views['all:all'].length,3);
 assert.equal(r.views['all:all'][0].matchedCount,5);assert.equal(r.views['omsi:all'][0].matchedCount,1);
 assert.equal(r.views['omsi:multiple-snapshots'][0].matchedCount,0);
 assert.equal(r.views['all:multiple-snapshots'][0].entries[0].gameCandidate,null);
 assert.deepEqual(buildFixtureLibraryPreview(),r);
});

test('fixture preview details remain bound to queried source and analysis identities',()=>{
 const r=buildFixtureLibraryPreview();
 assert.equal(Object.keys(r.details).length,5);
 const a=r.details['a'.repeat(64)];assert.equal(a.length,1);assert.equal(a[0].occurrences,2);
 const d=r.details['d'.repeat(64)];assert.equal(d.length,2);
 assert.deepEqual(d.map(s=>s.status).sort(),['blocked','probable']);
 assert.deepEqual(d.map(s=>s.gate).sort(),['fixture-pass','fixture-refused']);
 assert.equal(new Set(d.map(s=>s.snapshotId)).size,2);
 for(const pages of Object.values(r.views))for(const page of pages)for(const entry of page.entries){
  const analyses=r.details[entry.sourceDigest];
  assert.equal(analyses.length,entry.analysisCount);
  assert.equal(analyses.reduce((n,s)=>n+s.occurrences,0),entry.occurrences);
  for(const s of analyses){
   assert.equal(s.compatibility,'unknown');assert.equal(s.installation,'not-verified');
   assert.ok(s.observations.every(o=>o.ruleVersion==='1.0.0'&&!Object.hasOwn(o,'sourceDigest')));
  }
 }
});
