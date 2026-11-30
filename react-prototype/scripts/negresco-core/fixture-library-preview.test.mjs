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
   assert.ok(s.observations.every(o=>['1.0.0','2.0.0'].includes(o.ruleVersion)&&!Object.hasOwn(o,'sourceDigest')));
  }
 }
});

test('preview compares exactly the two distinct snapshots in both directions',()=>{
 const r=buildFixtureLibraryPreview(),key='d'.repeat(64);
 assert.deepEqual(Object.keys(r.comparisons),[key]);
 const [a,b]=r.comparisons[key];
 assert.equal(a.beforeSnapshotId,r.details[key][0].snapshotId);
 assert.equal(a.afterSnapshotId,r.details[key][1].snapshotId);
 assert.equal(b.beforeSnapshotId,a.afterSnapshotId);assert.equal(b.afterSnapshotId,a.beforeSnapshotId);
 assert.notEqual(a.comparisonDigest,b.comparisonDigest);
 assert.equal(a.changedModuleCount,2);assert.equal(b.changedModuleCount,2);
 assert.equal(a.modules[0].beforeRule,b.modules[0].afterRule);
 assert.equal(a.modules[0].afterRule,b.modules[0].beforeRule);
 assert.deepEqual(a.modules[2].evidenceAdded,b.modules[2].evidenceRemoved);
 assert.deepEqual(a.modules[2].evidenceRemoved,b.modules[2].evidenceAdded);
 assert.equal(a.beforeGate,b.afterGate);assert.equal(a.afterGate,b.beforeGate);
});

test('build preview uses restored SQLite records and discloses incomplete migrated history',()=>{
 const r=buildFixtureLibraryPreview();
 assert.deepEqual(r.history,{schemaVersion:3,recordedOccurrences:7,historyComplete:false,snapshotCount:6});
 const a='a'.repeat(64),b='b'.repeat(64);
 assert.equal(r.details[a][0].occurrences,2);assert.equal(r.details[a][0].historyComplete,false);
 assert.equal(r.details[b][0].historyComplete,true);
 const entries=r.views['all:all'].flatMap(p=>p.entries);
 assert.equal(entries.filter(e=>!e.historyComplete).length,1);
 assert.equal(entries.find(e=>e.sourceDigest===a).historyComplete,false);
 assert.equal(entries.reduce((sum,e)=>sum+e.occurrences,0),r.history.recordedOccurrences);
 assert.equal(Object.hasOwn(r,'databasePath'),false);
 assert.deepEqual(buildFixtureLibraryPreview(),r);
});

test('shared diagnostic uses exact stored snapshot identity and sanitized core observations',()=>{
 const r=buildFixtureLibraryPreview();assert.equal(Object.keys(r.diagnostics).length,8);
 for(const [sourceDigest,analyses] of Object.entries(r.details))for(const a of analyses){
  const d=r.diagnostics[a.snapshotId];assert.equal(d.sourceDigest,sourceDigest);assert.equal(d.snapshotId,a.snapshotId);
  assert.equal(d.status,a.status);assert.equal(d.gameCandidate,a.gameCandidate);assert.equal(d.gate,a.gate);
  assert.deepEqual(d.observations,a.observations);assert.deepEqual(d.missingModules,a.missingModules);
  assert.equal(d.compatibility,'unknown');assert.equal(d.operationsEnabled,false);
 }
});

test('controlled corpus shares a distinct content-derived incomplete snapshot and explicit provenance',()=>{
 const r=buildFixtureLibraryPreview(),c=r.omsiCorpus,d=r.diagnostics[c.provenance.snapshotId];
 assert.deepEqual(d,c.diagnostic);assert.equal(d.sourceDigest,c.provenance.sourceDigest);
 assert.equal(c.provenance.inventoryDigest,c.inventoryDigest);assert.equal(c.provenance.analysisDigest,c.analysisDigest);
 assert.equal(d.status,'incomplete');assert.equal(d.gameCandidate,null);assert.equal(d.gate,'fixture-incomplete');
 assert.equal(c.provenance.sourceAuthenticityVerified,false);assert.equal(c.provenance.author,null);
 assert.equal(c.provenance.version,null);assert.equal(c.provenance.mediaStatus,'not-inspected');
 assert.equal(Object.values(r.details).flat().some(a=>a.snapshotId===d.snapshotId),false);
 assert.equal(d.operationsEnabled,false);
});

test('SCS corpus preserves shared-format uncertainty and exact diagnostic identity',()=>{
 const r=buildFixtureLibraryPreview(),c=r.scsCorpus;
 assert.deepEqual(r.diagnostics[c.diagnostic.snapshotId],c.diagnostic);
 assert.deepEqual(c.possibleGames,['ets2','ats']);assert.equal(c.gameIdentified,false);
 assert.equal(c.diagnostic.gameCandidate,null);assert.equal(c.diagnostic.status,'incomplete');
 assert.notEqual(c.diagnostic.snapshotId,r.omsiCorpus.diagnostic.snapshotId);
 assert.equal(c.summary.errors,1);assert.equal(c.summary.warnings,1);assert.equal(c.summary.unknown,2);
 assert.deepEqual(c.findings.find(x=>x.code==='MISSING_REFERENCE').affectedRoots,['def/a.sui','def/b.sui']);
 assert.deepEqual(c.findings.find(x=>x.code==='CASE_MISMATCH').affectedRoots,['def/b.sui']);
 assert.deepEqual(c.findings.find(x=>x.code==='MATCHED_UNREADABLE_TARGET').affectedRoots,['def/a.sui']);
 assert.equal(c.operationsEnabled,false);assert.equal(c.sourceAuthenticityVerified,false);
});

test('review plans bind exact corpus report and snapshot identities without executable actions',()=>{
 const r=buildFixtureLibraryPreview();
 assert.equal(Object.keys(r.reviewPlans).length,2);
 for(const c of [r.omsiCorpus,r.scsCorpus]){
  const p=r.reviewPlans[c.diagnostic.snapshotId];
  assert.equal(p.snapshotId,c.diagnostic.snapshotId);assert.equal(p.sourceDigest,c.diagnostic.sourceDigest);
  assert.equal(p.reportDigest,c.analysisDigest??c.evidenceDigest);assert.equal(p.sourceProjectionDigest,c.projectionDigest);
  assert.equal(p.steps[0].code,'missing');
  assert.ok(p.steps.every(s=>s.manualReviewOnly&&!s.executable&&s.evidenceIds.length>0));
  for(const key of ['targetSelected','workspaceCreated','backupVerified','rollbackVerified','consentGranted','planAvailable','realWritesPerformed','operationsEnabled'])assert.equal(p[key],false);
  assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.steps)&&Object.isFrozen(p.steps[0].evidenceIds));
 }
 assert.deepEqual(buildFixtureLibraryPreview().reviewPlans,r.reviewPlans);
});
