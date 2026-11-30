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
