import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureDatabaseLab as make} from './database.mjs';
import {createFixtureSnapshot,MODULES} from './snapshot.mjs';
const refuse=/CORE_FIXTURE_DATABASE_REFUSED/;
const hash='a'.repeat(64);
function fixture(sourceDigest=hash,ruleVersion='1.0.0'){
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',observations:MODULES.map(moduleId=>({
  moduleId,ruleVersion,sourceDigest,state:'complete',evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]
 }))};
}
function lab(t){const db=make();t.after(()=>db.dispose());return db;}
test('SQLite database persists fixture across close/reopen with verified immutable identity',t=>{
 const d=lab(t),f=fixture(),expected=createFixtureSnapshot(f);
 assert.equal(d.open().schemaVersion,2);
 assert.deepEqual(d.putBatch([f]),[expected.snapshotId]);
 assert.deepEqual(d.select(expected.snapshotId),expected);
 assert.equal(d.close(),true);assert.equal(d.close(),false);
 assert.throws(()=>d.select(expected.snapshotId),refuse);
 assert.equal(d.open().snapshotCount,1);
 const s=d.select(expected.snapshotId);assert.deepEqual(s,expected);assert.ok(Object.isFrozen(s.observations));
 assert.equal(s.operationsEnabled,false);assert.equal(s.compatibility,'unknown');
});
test('identical content deduplicates while rule changes create a new snapshot',t=>{
 const d=lab(t);d.open();const f=fixture(),g=fixture(hash,'2.0.0');
 const [a,b,c]=d.putBatch([f,f,g]);assert.equal(a,b);assert.notEqual(a,c);
 assert.equal(d.status().snapshotCount,2);
 const matches=d.findBySource(hash);assert.equal(matches.length,2);
 assert.deepEqual(matches.map(x=>x.snapshotId),[a,c].sort());
 assert.deepEqual(d.findBySource('b'.repeat(64)),[]);
});
test('migration preserves v1 snapshot and creates indexed source lookup',t=>{
 const d=lab(t);d.open(1);const [id]=d.putBatch([fixture()]);
 assert.throws(()=>d.findBySource(hash),refuse);
 d.close();assert.equal(d.open(2).schemaVersion,2);
 assert.equal(d.findBySource(hash)[0].snapshotId,id);assert.equal(d.status().snapshotCount,1);
 d.close();assert.throws(()=>d.open(1),refuse);
 assert.equal(d.open(2).snapshotCount,1);
});
test('injected migration fault rolls back schema, row updates and version',t=>{
 const d=lab(t);d.open(1);const [id]=d.putBatch([fixture()]);d.close();
 assert.throws(()=>d.open(2,'rollback-v2'),refuse);
 assert.equal(d.open(1).schemaVersion,1);assert.equal(d.select(id).sourceDigest,hash);
 assert.throws(()=>d.findBySource(hash),refuse);
 d.close();assert.equal(d.open(2).schemaVersion,2);assert.equal(d.findBySource(hash)[0].snapshotId,id);
});
test('bad later record rolls back earlier insertion in the same batch',t=>{
 const d=lab(t);d.open();const f=fixture(),bad=fixture('b'.repeat(64));bad.scope='real-mod';
 assert.throws(()=>d.putBatch([f,bad]),refuse);assert.equal(d.status().snapshotCount,0);
 assert.equal(d.select(createFixtureSnapshot(f).snapshotId),null);
 assert.equal(d.putBatch([f]).length,1);assert.equal(d.status().snapshotCount,1);
});
test('lifetime row cap is transactional even when a batch partially fits',t=>{
 const d=lab(t);d.open();
 for(let i=0;i<8;i++){const start=i*32,n=i===7?31:32;
  d.putBatch(Array.from({length:n},(_,j)=>fixture((start+j).toString(16).padStart(64,'0'))));}
 assert.equal(d.status().snapshotCount,255);
 assert.throws(()=>d.putBatch([fixture('c'.repeat(64)),fixture('d'.repeat(64))]),refuse);
 assert.equal(d.status().snapshotCount,255);assert.deepEqual(d.findBySource('c'.repeat(64)),[]);
 d.putBatch([fixture('c'.repeat(64))]);assert.equal(d.status().snapshotCount,256);
});
test('SQL-like keys, real content, forged metadata and oversized batches refuse',t=>{
 const d=lab(t);d.open();
 for(const key of ["' OR 1=1 --",'/private/file',null,{},'A'.repeat(64)]){
  assert.throws(()=>d.select(key),refuse);assert.throws(()=>d.findBySource(key),refuse);
 }
 assert.throws(()=>d.putBatch([]),refuse);assert.throws(()=>d.putBatch(Array(33).fill(fixture())),refuse);
 const f=fixture();f.path='/private/file';assert.throws(()=>d.putBatch([f]),refuse);
 let invoked=false;const a=[fixture()];Object.defineProperty(a,'0',{get(){invoked=true;return fixture();}});
 assert.throws(()=>d.putBatch(a),refuse);assert.equal(invoked,false);assert.equal(d.status().snapshotCount,0);
});
test('only sanitized immutable database status and no external path or SQL API',t=>{
 const d=lab(t);const status=d.open();assert.ok(Object.isFrozen(status));
 assert.equal(status.productionDatabase,false);assert.equal(status.operationsEnabled,false);
 assert.equal(Object.hasOwn(d,'path'),false);assert.equal(Object.hasOwn(d,'exec'),false);
 assert.throws(()=>d.open(),refuse);assert.equal(d.dispose(),true);assert.equal(d.dispose(),false);
 assert.throws(()=>d.open(),refuse);assert.throws(()=>d.status(),refuse);
});

test('v3 records duplicate occurrences and distinct revisions across close and reopen',t=>{
 const d=lab(t);d.open(3);const a=fixture(),b=fixture(hash,'2.0.0');
 d.putBatch([a,a,b]);d.close();assert.equal(d.open(3).schemaVersion,3);
 const h=d.historyBySource(hash);assert.equal(h.recordedOccurrences,3);assert.equal(h.historyComplete,true);
 assert.equal(h.entries.length,2);assert.equal(h.entries.find(e=>e.snapshot.snapshotId===createFixtureSnapshot(a).snapshotId).recordedOccurrences,2);
 assert.equal(d.findBySource(hash).length,2);assert.equal(h.productionDatabase,false);assert.equal(h.operationsEnabled,false);
});
test('v3 migration never invents historical occurrence counts lost by v2 deduplication',t=>{
 const d=lab(t);d.open(2);d.putBatch([fixture(),fixture(),fixture()]);d.close();
 d.open(3);let h=d.historyBySource(hash);assert.equal(h.recordedOccurrences,1);assert.equal(h.historyComplete,false);
 d.putBatch([fixture(),fixture(hash,'2.0.0')]);h=d.historyBySource(hash);
 assert.equal(h.recordedOccurrences,3);assert.equal(h.historyComplete,false);
 assert.equal(h.entries.find(e=>!e.historyComplete).recordedOccurrences,2);
 assert.equal(h.entries.find(e=>e.historyComplete).recordedOccurrences,1);
});
test('v3 migration fault restores v2 database and allows subsequent migration',t=>{
 const d=lab(t);d.open(2);const [id]=d.putBatch([fixture()]);d.close();
 assert.throws(()=>d.open(3,'rollback-v3'),refuse);
 assert.equal(d.open(2).snapshotCount,1);assert.equal(d.select(id).sourceDigest,hash);
 assert.throws(()=>d.historyBySource(hash),refuse);d.close();d.open(3);
 assert.equal(d.historyBySource(hash).entries[0].historyComplete,false);
});
test('v3 occurrence cap rolls back both increments and new snapshots in the same transaction',t=>{
 const d=lab(t);d.open(3);const a=fixture(),b=fixture(hash,'2.0.0');
 for(let i=0;i<4;i++)d.putBatch(Array(32).fill(a));
 assert.equal(d.historyBySource(hash).recordedOccurrences,128);
 assert.throws(()=>d.putBatch([b,a]),refuse);
 assert.equal(d.status().snapshotCount,1);assert.equal(d.historyBySource(hash).recordedOccurrences,128);
 assert.throws(()=>d.putBatch([b,{...a,scope:'real-mod'}]),refuse);
 assert.equal(d.status().snapshotCount,1);
});
test('v3 history is immutable and bounded to declared source identities',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture('b'.repeat(64))]);
 const h=d.historyBySource(hash);assert.equal(h.entries.length,1);assert.equal(h.recordedOccurrences,1);
 assert.ok(Object.isFrozen(h)&&Object.isFrozen(h.entries)&&Object.isFrozen(h.entries[0])&&Object.isFrozen(h.entries[0].snapshot));
 assert.equal(h.sourceAuthenticityVerified,false);
 for(const invalid of [null,'../file',"\' OR 1=1 --",'A'.repeat(64)])assert.throws(()=>d.historyBySource(invalid),refuse);
 assert.equal(d.historyBySource('c'.repeat(64)).recordedOccurrences,0);
 d.close();assert.throws(()=>d.historyBySource(hash),refuse);
});

test('v3 migration accepts existing v1 data and preserves identity through both intermediate schemas',t=>{
 const d=lab(t);d.open(1);const a=fixture(),[id]=d.putBatch([a]);d.close();
 assert.equal(d.open(3).schemaVersion,3);
 const h=d.historyBySource(hash);
 assert.equal(h.entries.length,1);assert.equal(h.entries[0].snapshot.snapshotId,id);
 assert.equal(h.recordedOccurrences,1);assert.equal(h.historyComplete,false);
 d.close();assert.throws(()=>d.open(2),refuse);
 assert.equal(d.open(3).snapshotCount,1);
});
test('v3 fault from v1 leaves the completed v2 migration intact and v3 retryable',t=>{
 const d=lab(t);d.open(1);const [id]=d.putBatch([fixture()]);d.close();
 assert.throws(()=>d.open(3,'rollback-v3'),refuse);
 assert.equal(d.open(2).schemaVersion,2);assert.equal(d.findBySource(hash)[0].snapshotId,id);
 d.close();assert.equal(d.open(3).schemaVersion,3);
 assert.equal(d.historyBySource(hash).entries[0].historyComplete,false);
});

const libraryQuery=(patch={})=>({game:null,status:null,sourcePrefix:null,offset:0,limit:32,expectedIndexDigest:null,...patch});
test('persisted library query reconstructs duplicate and divergent groups after reopen',t=>{
 const d=lab(t);d.open(3);
 d.putBatch([fixture(),fixture(),fixture(hash,'2.0.0'),fixture('b'.repeat(64))]);
 const first=d.queryLibrary(libraryQuery());d.close();d.open(3);
 assert.deepEqual(d.queryLibrary(libraryQuery()),first);
 assert.equal(first.recordedOccurrences,4);assert.equal(first.sourceCount,2);assert.equal(first.historyComplete,true);
 const group=first.entries.find(e=>e.sourceDigest===hash);
 assert.equal(group.recordedOccurrences,3);assert.equal(group.analysisCount,2);assert.equal(group.status,'multiple-snapshots');
 assert.equal(group.gameCandidate,null);assert.equal(group.historyComplete,true);
 assert.equal(first.fixtureDatabaseQueried,true);assert.equal(first.productionDatabase,false);assert.equal(first.operationsEnabled,false);
 assert.equal(d.queryLibrary(libraryQuery({status:'multiple-snapshots'})).matchedCount,1);
});
test('persisted library query keeps incomplete migrated history explicit',t=>{
 const d=lab(t);d.open(2);d.putBatch([fixture(),fixture()]);d.close();d.open(3);
 d.putBatch([fixture(),fixture('b'.repeat(64))]);
 const r=d.queryLibrary(libraryQuery());assert.equal(r.recordedOccurrences,3);assert.equal(r.historyComplete,false);
 assert.equal(r.entries[0].historyComplete,false);assert.equal(r.entries[0].recordedOccurrences,2);
 assert.equal(r.entries[1].historyComplete,true);
});
test('persisted library pagination refuses stale occurrence index and invalid query',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture('b'.repeat(64))]);
 const first=d.queryLibrary(libraryQuery({limit:1}));assert.equal(first.nextOffset,1);
 const second=d.queryLibrary(libraryQuery({offset:1,limit:1,expectedIndexDigest:first.indexDigest}));
 assert.equal(second.entries[0].sourceDigest,'b'.repeat(64));assert.equal(second.nextOffset,null);
 d.putBatch([fixture()]);assert.throws(()=>d.queryLibrary(libraryQuery({offset:1,limit:1,expectedIndexDigest:first.indexDigest})),refuse);
 assert.throws(()=>d.queryLibrary(libraryQuery({operationsEnabled:true})),refuse);
 assert.ok(Object.isFrozen(first)&&Object.isFrozen(first.entries)&&Object.isFrozen(first.entries[0]));
});
test('persisted weighted query covers more than 128 recorded occurrences without truncation',t=>{
 const d=lab(t);d.open(3);
 for(let i=0;i<4;i++)d.putBatch(Array(32).fill(fixture()));
 assert.equal(d.queryLibrary(libraryQuery()).recordedOccurrences,128);
 d.putBatch([fixture('b'.repeat(64))]);
 const r=d.queryLibrary(libraryQuery());assert.equal(r.recordedOccurrences,129);
 assert.equal(r.sourceCount,2);assert.equal(r.entries[0].occurrences,128);assert.equal(r.entries[1].occurrences,1);
 assert.equal(d.status().snapshotCount,2);assert.equal(d.historyBySource(hash).recordedOccurrences,128);
});
test('persisted query is unavailable on old schemas and closed or disposed lab',t=>{
 const d=lab(t);d.open(2);assert.throws(()=>d.queryLibrary(libraryQuery()),refuse);
 d.close();assert.throws(()=>d.queryLibrary(libraryQuery()),refuse);
 d.open(3);const r=d.queryLibrary(libraryQuery());assert.equal(r.sourceCount,0);assert.equal(r.recordedOccurrences,0);
 d.dispose();assert.throws(()=>d.queryLibrary(libraryQuery()),refuse);
});

test('persisted weighted query reaches all 256 stored snapshots with stable pagination',t=>{
 const d=lab(t);d.open(3);
 for(let start=0;start<256;start+=32)d.putBatch(Array.from({length:32},(_,i)=>fixture((start+i).toString(16).padStart(64,'0'))));
 const seen=[];let offset=0,expectedIndexDigest=null;
 do{
  const page=d.queryLibrary(libraryQuery({offset,expectedIndexDigest}));
  assert.equal(page.sourceCount,256);assert.equal(page.recordedOccurrences,256);
  seen.push(...page.entries.map(e=>e.sourceDigest));offset=page.nextOffset;expectedIndexDigest=page.indexDigest;
 }while(offset!==null);
 assert.equal(seen.length,256);assert.equal(new Set(seen).size,256);
 assert.deepEqual(seen,[...seen].sort());assert.equal(d.status().snapshotCount,256);
});

test('library query cache reuses one immutable index across different filters and pages',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture('b'.repeat(64))]);
 assert.equal(d.libraryCacheStatus().cached,false);
 const first=d.queryLibrary(libraryQuery({limit:1}));
 const second=d.queryLibrary(libraryQuery({offset:1,limit:1,expectedIndexDigest:first.indexDigest}));
 assert.equal(second.entries[0].sourceDigest,'b'.repeat(64));
 assert.equal(d.queryLibrary(libraryQuery({game:'omsi'})).matchedCount,2);
 const status=d.libraryCacheStatus();
 assert.equal(status.builds,1);assert.equal(status.hits,2);assert.equal(status.cached,true);
 assert.equal(status.databaseRowsRecheckedPerQuery,true);assert.equal(status.operationsEnabled,false);
 assert.ok(Object.isFrozen(status));
});
test('library query cache invalidates on writes, failed transactions and reopening',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture()]);const first=d.queryLibrary(libraryQuery());
 d.putBatch([fixture()]);assert.equal(d.libraryCacheStatus().cached,false);
 const second=d.queryLibrary(libraryQuery());assert.notEqual(first.indexDigest,second.indexDigest);
 assert.equal(second.recordedOccurrences,2);
 assert.throws(()=>d.putBatch([fixture(),{...fixture(),scope:'real-mod'}]),refuse);
 assert.equal(d.libraryCacheStatus().cached,false);assert.deepEqual(d.queryLibrary(libraryQuery()),second);
 d.close();assert.throws(()=>d.libraryCacheStatus(),refuse);d.open(3);
 assert.equal(d.libraryCacheStatus().cached,false);assert.deepEqual(d.queryLibrary(libraryQuery()),second);
 assert.equal(d.libraryCacheStatus().builds,4);assert.equal(d.libraryCacheStatus().invalidations,3);
});
test('library query cache clears on refusal and stale digest never returns old page',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture('b'.repeat(64))]);
 const first=d.queryLibrary(libraryQuery({limit:1}));d.putBatch([fixture()]);
 assert.throws(()=>d.queryLibrary(libraryQuery({offset:1,limit:1,expectedIndexDigest:first.indexDigest})),refuse);
 assert.equal(d.libraryCacheStatus().cached,false);
 assert.equal(d.queryLibrary(libraryQuery()).recordedOccurrences,3);
 assert.throws(()=>d.queryLibrary(libraryQuery({operationsEnabled:true})),refuse);
 assert.equal(d.libraryCacheStatus().cached,false);
});

test('persisted library batch returns exactly the same ordered reports with one SQLite row check',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture(),fixture('b'.repeat(64))]);
 const queries=[libraryQuery({limit:1}),libraryQuery({game:'omsi'}),libraryQuery({status:'blocked'})];
 const before=d.libraryCacheStatus(),batch=d.queryLibraryBatch(queries),after=d.libraryCacheStatus();
 assert.equal(after.rowChecks-before.rowChecks,1);assert.equal(after.builds-before.builds,1);
 assert.equal(after.databaseRowsRecheckedPerBatch,true);
 assert.deepEqual(batch,queries.map(q=>d.queryLibrary(q)));
 assert.ok(Object.isFrozen(batch)&&batch.every(Object.isFrozen));
 assert.equal(new Set(batch.map(x=>x.indexDigest)).size,1);
});
test('persisted library batch shares fresh history across pages and refuses stale digest without partial reports',t=>{
 const d=lab(t);d.open(3);d.putBatch([fixture(),fixture('b'.repeat(64))]);
 const first=d.queryLibrary(libraryQuery({limit:1}));
 const page2=libraryQuery({offset:1,limit:1,expectedIndexDigest:first.indexDigest});
 const before=d.libraryCacheStatus();
 const batch=d.queryLibraryBatch([libraryQuery({limit:1}),page2]);
 assert.equal(batch[1].entries[0].sourceDigest,'b'.repeat(64));
 assert.equal(d.libraryCacheStatus().rowChecks-before.rowChecks,1);
 assert.equal(d.libraryCacheStatus().hits-before.hits,1);
 d.putBatch([fixture()]);
 assert.throws(()=>d.queryLibraryBatch([libraryQuery(),page2]),refuse);
 assert.equal(d.libraryCacheStatus().cached,false);
 assert.equal(d.queryLibrary(libraryQuery()).recordedOccurrences,3);
});
test('persisted library batch bounds requests, refuses getters, sparse arrays and invalid entries',t=>{
 const d=lab(t);d.open(3);
 for(const invalid of [null,[],Array(33).fill(libraryQuery()),Array(2),{0:libraryQuery(),length:1}])assert.throws(()=>d.queryLibraryBatch(invalid),refuse);
 let invoked=false;const accessor=[libraryQuery()];Object.defineProperty(accessor,'0',{get(){invoked=true;return libraryQuery();}});
 assert.throws(()=>d.queryLibraryBatch(accessor),refuse);assert.equal(invoked,false);
 assert.throws(()=>d.queryLibraryBatch([libraryQuery(),libraryQuery({operationsEnabled:true})]),refuse);
 assert.equal(d.libraryCacheStatus().cached,false);
 assert.equal(d.queryLibraryBatch(Array(32).fill(libraryQuery())).length,32);
 d.close();assert.throws(()=>d.queryLibraryBatch([libraryQuery()]),refuse);
 d.open(3);assert.equal(d.queryLibraryBatch([libraryQuery()])[0].sourceCount,0);
});
