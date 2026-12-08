import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixturePersistentCacheLab as make} from './publication.mjs';
import {MODULES,createFixtureSnapshot} from './snapshot.mjs';
function fixture(letter='a',rule='1.0.0'){
 const sourceDigest=letter.repeat(64);
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion:rule,state:'complete',
 evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
}
function publish(p,id,input,policy='1.0.0'){
 const snapshotId=createFixtureSnapshot(input).snapshotId;
 p.enqueue({taskId:id,priority:'normal',expectedSnapshotId:snapshotId},policy);
 assert.equal(p.claimNext().taskId,id);return p.complete(id,input);
}
function lab(t,clock=()=>100){const p=make(clock);t.after(()=>p.dispose());p.open(4);return p;}
test('V3 migration retains journal, cache begins empty and legacy policy is not invented',t=>{
 const p=make(()=>100);t.after(()=>p.dispose());p.open(3);
 const a=publish(p,'old',fixture(),null),before=p.status().journal;
 p.close();p.open(4);assert.deepEqual(p.status().journal,before);
 assert.equal(p.cacheStatus().entries,0);assert.throws(()=>p.cachePublish('old'),/REFUSED/);
 assert.deepEqual(p.select(a.snapshotId),a);
});
test('committed binding persists across reopen, exact policy and rules required',t=>{
 const p=lab(t),f=fixture(),s=publish(p,'one',f);
 assert.equal(p.cachePublish('one'),'stored');assert.deepEqual(p.cacheLookup('1.0.0',f),s);
 p.close();p.open(4);assert.deepEqual(p.cacheLookup('1.0.0',f),s);
 assert.equal(p.cacheLookup('2.0.0',f),null);assert.equal(p.cacheLookup('1.0.0',fixture('a','2.0.0')),null);
 assert.equal(p.cacheLookup('1.0.0',fixture('b')),null);
});
test('queued, cancelled and no-policy tasks cannot seed cache',t=>{
 const p=lab(t),f=fixture(),snapshotId=createFixtureSnapshot(f).snapshotId;
 p.enqueue({taskId:'queued',priority:'normal',expectedSnapshotId:snapshotId},'1.0.0');
 assert.throws(()=>p.cachePublish('queued'),/REFUSED/);p.requestCancel('queued');
 assert.throws(()=>p.cachePublish('queued'),/REFUSED/);
 publish(p,'no-policy',f,null);assert.throws(()=>p.cachePublish('no-policy'),/REFUSED/);
 assert.equal(p.cacheStatus().entries,0);
});
test('TTL persists and duplicate insertion and hits cannot extend lifetime',t=>{
 let now=100;const p=lab(t,()=>now),f=fixture();publish(p,'one',f);p.cachePublish('one');
 now=60099;assert.equal(p.cachePublish('one'),'unchanged');assert.ok(p.cacheLookup('1.0.0',f));
 p.close();p.open(4);now=60100;assert.equal(p.cacheLookup('1.0.0',f),null);assert.equal(p.cacheStatus().entries,0);
});
test('clock rollback disables cache across reopen without losing publication',t=>{
 let now=100;const p=lab(t,()=>now),f=fixture(),s=publish(p,'one',f);p.cachePublish('one');
 now=99;assert.equal(p.cacheLookup('1.0.0',f),null);p.close();p.open(4);now=200;
 assert.equal(p.cacheStatus().reason,'clock-invalid');assert.equal(p.cachePublish('one'),'disabled');assert.deepEqual(p.select(s.snapshotId),s);
});
test('conflicting same-key result disables cache, preserves both publications',t=>{
 const p=lab(t),a=fixture(),b=fixture();b.observations[2].evidence[0].game='ats';
 publish(p,'one',a);p.cachePublish('one');publish(p,'two',b);
 assert.equal(p.cachePublish('two'),'conflict');p.close();p.open(4);
 assert.equal(p.cacheStatus().reason,'conflict');assert.equal(p.cacheStatus().entries,0);assert.equal(p.status().database.snapshotCount,2);
});
test('current refused evidence invalidates variants by source, unrelated source retained',t=>{
 const p=lab(t),a=fixture(),b=fixture('b');publish(p,'one',a);p.cachePublish('one');
 publish(p,'two',a,'2.0.0');p.cachePublish('two');publish(p,'three',b);p.cachePublish('three');
 a.gate='fixture-refused';assert.equal(p.cacheLookup('1.0.0',a),null);assert.equal(p.cacheStatus().entries,1);
 assert.ok(p.cacheLookup('1.0.0',b));assert.equal(p.cacheInvalidateSource(b.sourceDigest),1);
 assert.equal(p.status().database.snapshotCount,2);
});
test('bounded LRU evicts oldest unused reference without deleting publication',t=>{
 const p=lab(t);
 for(let i=0;i<16;i++){const f=fixture(i.toString(16));publish(p,'job-'+i,f);p.cachePublish('job-'+i);}
 assert.ok(p.cacheLookup('1.0.0',fixture('0')));
 const extra=fixture('0','2.0.0');publish(p,'extra',extra);p.cachePublish('extra');
 assert.equal(p.cacheStatus().entries,16);assert.ok(p.cacheLookup('1.0.0',fixture('0')));
 assert.equal(p.cacheLookup('1.0.0',fixture('1')),null);assert.equal(p.status().database.snapshotCount,17);
});
