import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixturePublicationLab as make,runFixtureQueueCrashTrial} from './publication.mjs';
import {MODULES,createFixtureSnapshot} from './snapshot.mjs';
function fixture(letter='a'){
 const sourceDigest=letter.repeat(64);
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion:'1.0.0',state:'complete',
 evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
}
const id=input=>createFixtureSnapshot(input).snapshotId;
const spec=(taskId,priority='normal',input=fixture())=>({taskId,priority,expectedSnapshotId:id(input)});
function lab(t,version=3){const p=make();t.after(()=>p.dispose());p.open(version);return p;}
test('V3 migration preserves exact historical journal without inventing priority or input',t=>{
 const p=lab(t,2);p.transition('legacy','queued');p.transition('legacy','running');p.complete('legacy',fixture());
 const old=p.status().journal;p.close();p.open(3);
 assert.deepEqual(p.status().journal,old);assert.deepEqual(p.queueStatus().tasks,[{taskId:'legacy',state:'completed',spec:null,legacyMetadataUnknown:true}]);
 p.enqueue(spec('new'));assert.equal(p.claimNext().taskId,'new');p.complete('new',fixture());
 assert.equal(p.status().database.snapshotCount,1);assert.equal(p.status().journal.publications.length,2);
 p.close();assert.throws(()=>p.open(2),/REFUSED/);p.open(3);
 assert.equal(p.queueStatus().tasks[1].legacyMetadataUnknown,false);
});
test('priority and FIFO persist; single active slot and no unsupported direct claim',t=>{
 const p=lab(t);
 for(const [name,priority] of [['low','low'],['high-first','high'],['normal','normal'],['high-second','high']])p.enqueue(spec(name,priority));
 assert.throws(()=>p.transition('low','running'),/REFUSED/);
 assert.throws(()=>p.transition('bare','queued'),/REFUSED/);
 for(const name of ['high-first','high-second','normal','low']){
  assert.equal(p.claimNext().taskId,name);assert.equal(p.claimNext(),null);
  p.complete(name,fixture());
 }
 assert.equal(p.claimNext(),null);assert.equal(p.status().database.snapshotCount,1);
 assert.equal(p.status().journal.publications.length,4);
});
test('wrong completion identity refused without publication or changing running task',t=>{
 const p=lab(t);p.enqueue(spec('one'));p.claimNext();
 assert.throws(()=>p.complete('one',fixture('b')),/REFUSED/);
 assert.equal(p.queueStatus().tasks[0].state,'running');
 assert.equal(p.status().database.snapshotCount,0);p.complete('one',fixture());
 assert.equal(p.status().journal.publications.length,1);
});
test('reopen retains priority and exact identity but interrupts unfinished tasks without replay',t=>{
 const p=lab(t);p.enqueue(spec('queued','low'));p.enqueue(spec('running','high'));p.claimNext();
 const old=p.queueStatus().tasks.map(x=>x.spec);p.close();
 assert.deepEqual(p.open(3).recovered,['queued','running']);
 assert.deepEqual(p.queueStatus().tasks.map(x=>x.spec),old);
 assert.deepEqual(p.queueStatus().tasks.map(x=>x.state),['interrupted','interrupted']);
 assert.equal(p.claimNext(),null);assert.throws(()=>p.enqueue(spec('queued')),/REFUSED/);
 p.enqueue(spec('fresh'));assert.equal(p.claimNext().taskId,'fresh');p.complete('fresh',fixture());
 const end=p.queueStatus();p.close();assert.deepEqual(p.open(3).recovered,[]);assert.deepEqual(p.queueStatus(),end);
});
test('invalid or duplicate admission is atomic; terminal cancellation cannot publish',t=>{
 const p=lab(t);
 for(const invalid of [null,{...spec('x'),path:'../game'},spec('bad','urgent'),{...spec('x'),expectedSnapshotId:'bad'},spec('../bad')])
  assert.throws(()=>p.enqueue(invalid),/REFUSED/);
 assert.equal(p.status().journal.events,0);
 p.enqueue(spec('one'));assert.throws(()=>p.enqueue(spec('one')),/REFUSED/);
 p.transition('one','cancelled');assert.equal(p.claimNext(),null);assert.throws(()=>p.complete('one',fixture()),/REFUSED/);
 assert.equal(p.status().journal.events,2);assert.equal(p.status().database.snapshotCount,0);
});
test('legacy unfinished task is interrupted at migration without acquiring a spec',t=>{
 const p=lab(t,1);p.transition('old','queued');p.close();
 assert.deepEqual(p.open(3).recovered,['old']);
 assert.deepEqual(p.queueStatus().tasks,[{taskId:'old',state:'interrupted',spec:null,legacyMetadataUnknown:true}]);
 assert.equal(p.claimNext(),null);
});

for(const point of ['queue-after-event','queue-after-spec','queue-after-commit','claim-before-commit','claim-after-commit']){
 test('actual queue process death at '+point,{timeout:25000},async()=>{
  const r=await runFixtureQueueCrashTrial(point);
  const admitted=!['queue-after-event','queue-after-spec'].includes(point);
  assert.deepEqual(r,{point,abruptChildDeathObserved:true,
   beforeRecovery:!admitted?'absent':point==='claim-after-commit'?'running':'queued',
   admissionPersisted:admitted,afterRecovery:admitted?'interrupted':'absent',seedPreserved:true,
   orphanPublication:false,recoveryIdempotent:true,automaticReplay:false,productionIntegrated:false,operationsEnabled:false});
  console.log('NEGRESCO_CORE_QUEUE_CRASH',JSON.stringify(r));
 });
}
test('unsupported queue crash checkpoint refused',async()=>{
 await assert.rejects(runFixtureQueueCrashTrial('arbitrary'),/REFUSED/);
});
