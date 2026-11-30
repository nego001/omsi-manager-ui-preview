import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildFixtureWorkspacePreview} from '../fixture-workspace-preview.mjs';
import {buildFixtureOmsiCorpus,createFixedOmsiFixtureFiles} from '../fixture-omsi-corpus.mjs';
test('fixed workspace reanalysis binds independent derivative to original corpus and changes only unused text',()=>{
 const original=buildFixtureOmsiCorpus(),w=buildFixtureWorkspacePreview();
 assert.equal(w.sourceSnapshotId,original.diagnostic.snapshotId);
 assert.equal(w.sourceReportDigest,original.analysisDigest);
 assert.equal(w.sourceDigest,original.provenance.sourceDigest);
 assert.notEqual(w.sourceDigest,w.derivedDigest);assert.notEqual(w.originalFileDigest,w.derivedFileDigest);
 assert.equal(w.changedFile,'unused.txt');assert.equal(w.summary.filesChanged,1);
 assert.equal(w.summary.filesAdded,0);assert.equal(w.summary.filesRemoved,0);assert.equal(w.summary.dependencyChanges,0);
 assert.equal(w.summary.newlyDetected,0);assert.equal(w.summary.notDetectedAfter,0);
 assert.equal(w.originalPreserved,true);assert.equal(w.independentBuffers,true);assert.equal(w.fixtureReanalysisPerformed,true);
 for(const key of ['realWorkspaceCreated','realWritesPerformed','realReadsPerformed','repairVerified','compatibilityVerified','operationsEnabled'])assert.equal(w[key],false);
 const {workspaceDigest,...body}=w;assert.equal(workspaceDigest,createHash('sha256').update(JSON.stringify(body),'utf8').digest('hex'));
 assert.ok(Object.isFrozen(w)&&Object.isFrozen(w.summary));
 assert.deepEqual(buildFixtureOmsiCorpus(),original);assert.deepEqual(buildFixtureWorkspacePreview(),w);
});
test('fixed source factory never retains mutable working buffers across calls',()=>{
 const a=createFixedOmsiFixtureFiles(),b=createFixedOmsiFixtureFiles();
 const original=Buffer.from(b[0].bytes);a[0].bytes.fill(0);
 assert.deepEqual(b[0].bytes,original);assert.deepEqual(createFixedOmsiFixtureFiles()[0].bytes,original);
});
