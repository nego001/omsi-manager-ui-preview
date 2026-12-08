import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixturePublicationLab,runFixturePublicationMigrationCrashTrial} from './publication.mjs';
import {MODULES} from './snapshot.mjs';
function fixture(letter,ruleVersion='1.0.0'){
 const sourceDigest=letter.repeat(64);
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion,state:'complete',
 evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
}
function publish(p,id,input){p.transition(id,'queued');p.transition(id,'running');return p.complete(id,input);}
test('V1 to V2 retains exact snapshot IDs, journal chain and duplicate bindings',t=>{
 const p=createFixturePublicationLab();t.after(()=>p.dispose());p.open();
 const a=publish(p,'one',fixture('a'));publish(p,'two',fixture('a'));
 const b=publish(p,'three',fixture('a','2.0.0'));const c=publish(p,'four',fixture('b'));
 const before=p.status();assert.throws(()=>p.findBySource(a.sourceDigest),/REFUSED/);
 p.close();assert.deepEqual(p.open(2).recovered,[]);
 assert.deepEqual(p.status().journal,before.journal);assert.equal(p.status().database.schemaVersion,2);
 assert.deepEqual(p.findBySource(a.sourceDigest),[a,b].sort((x,y)=>x.snapshotId.localeCompare(y.snapshotId)));
 assert.deepEqual(p.findBySource(c.sourceDigest),[c]);assert.deepEqual(p.findBySource('c'.repeat(64)),[]);
 const d=publish(p,'five',fixture('c'));assert.deepEqual(p.findBySource(d.sourceDigest),[d]);
 const final=p.status();p.close();assert.throws(()=>p.open(1),/REFUSED/);
 assert.throws(()=>p.open(4),/REFUSED/);assert.deepEqual(p.open(2).recovered,[]);
 assert.deepEqual(p.status(),final);assert.throws(()=>p.findBySource('../file'),/REFUSED/);
});
for(const point of ['migration-after-column','migration-before-commit','migration-after-commit']){
 test('actual migration process death at '+point,{timeout:25000},async()=>{
  const r=await runFixturePublicationMigrationCrashTrial(point);
  assert.deepEqual(r,{point,abruptChildDeathObserved:true,schemaAfterDeath:point==='migration-after-commit'?2:1,
   schemaAfterRecovery:2,seedPreserved:true,historyPreserved:true,interruptedTaskRecovered:true,
   recoveryIdempotent:true,automaticReplay:false,powerLossCertified:false,productionIntegrated:false,operationsEnabled:false});
  console.log('NEGRESCO_CORE_MIGRATION_CRASH',JSON.stringify(r));
 });
}
test('unknown migration checkpoint refused',async()=>{await assert.rejects(runFixturePublicationMigrationCrashTrial('arbitrary'),/REFUSED/);});
