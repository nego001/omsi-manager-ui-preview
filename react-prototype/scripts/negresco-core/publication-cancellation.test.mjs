import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixturePublicationLab as make,runFixtureCancellationCrashTrial} from './publication.mjs';
import {MODULES,createFixtureSnapshot} from './snapshot.mjs';
function fixture(){
 const sourceDigest='a'.repeat(64);
 return {scope:'synthetic-fixture',sourceDigest,gate:'fixture-pass',
 observations:MODULES.map(moduleId=>({moduleId,sourceDigest,ruleVersion:'1.0.0',state:'complete',
 evidence:moduleId==='definitions'?[{game:'omsi',signal:'format-specific'}]:[]}))};
}
const input=fixture(),snapshotId=createFixtureSnapshot(input).snapshotId;
const spec=taskId=>({taskId,priority:'normal',expectedSnapshotId:snapshotId});
function lab(t){const p=make();t.after(()=>p.dispose());p.open(3);return p;}
test('running cancellation retains slot until exact claim acknowledges and blocks all late publication',t=>{
 const p=lab(t);p.enqueue(spec('first'));p.enqueue(spec('second'));
 const claim=p.claimNext();assert.equal(claim.taskId,'first');
 assert.throws(()=>p.confirmCancellation(claim),/REFUSED/);
 assert.throws(()=>p.transition('first','cancelled'),/REFUSED/);
 assert.equal(p.requestCancel('first'),'cancelling');assert.equal(p.requestCancel('first'),false);
 assert.equal(p.claimNext(),null);assert.throws(()=>p.complete('first',input),/REFUSED/);
 assert.throws(()=>p.transition('first','failed'),/REFUSED/);
 assert.throws(()=>p.transition('first','cancelled'),/REFUSED/);
 assert.throws(()=>p.confirmCancellation({...claim}),/REFUSED/);
 assert.equal(p.status().database.snapshotCount,0);
 assert.equal(p.confirmCancellation(claim),true);assert.throws(()=>p.confirmCancellation(claim),/REFUSED/);
 assert.throws(()=>p.complete('first',input),/REFUSED/);
 assert.equal(p.claimNext().taskId,'second');p.complete('second',input);
 assert.deepEqual(p.status().journal.publications,[{taskId:'second',snapshotId}]);
});
test('queued cancellation is terminal immediately, duplicate and missing requests do not mutate history',t=>{
 const p=lab(t);p.enqueue(spec('first'));assert.equal(p.requestCancel('first'),'cancelled');
 const before=p.status();assert.equal(p.requestCancel('first'),false);assert.equal(p.requestCancel('missing'),false);
 assert.equal(p.claimNext(),null);assert.deepEqual(p.status(),before);
 assert.throws(()=>p.requestCancel('../file'),/REFUSED/);
 assert.throws(()=>p.complete('first',input),/REFUSED/);
});
test('reopening cancels no worker by assertion; pending cancellation becomes interrupted and stale claim refused',t=>{
 const p=lab(t);p.enqueue(spec('first'));const claim=p.claimNext();p.requestCancel('first');
 p.close();assert.deepEqual(p.open(3).recovered,['first']);
 assert.equal(p.queueStatus().tasks[0].state,'interrupted');assert.throws(()=>p.confirmCancellation(claim),/REFUSED/);
 assert.equal(p.claimNext(),null);p.enqueue(spec('new'));const next=p.claimNext();p.requestCancel('new');
 assert.throws(()=>p.confirmCancellation(claim),/REFUSED/);assert.equal(p.confirmCancellation(next),true);
});
test('V3 four-event cancellation capacity permits all 128 tasks to settle without exhaustion',t=>{
 const p=lab(t);
 for(let i=0;i<128;i++){const id='job-'+i;p.enqueue(spec(id));const claim=p.claimNext();p.requestCancel(id);p.confirmCancellation(claim);}
 assert.equal(p.status().journal.events,512);assert.equal(p.queueStatus().tasks.length,128);
 assert.throws(()=>p.enqueue(spec('overflow')),/REFUSED/);p.close();assert.deepEqual(p.open(3).recovered,[]);
 assert.equal(p.status().journal.events,512);
});
for(const point of ['cancel-request-before-commit','cancel-request-after-commit','cancel-confirm-before-commit','cancel-confirm-after-commit']){
 test('actual cancellation process death at '+point,{timeout:25000},async()=>{
  const r=await runFixtureCancellationCrashTrial(point);
  const beforeRecovery=point==='cancel-request-before-commit'?'running':point==='cancel-confirm-after-commit'?'cancelled':'cancelling';
  assert.deepEqual(r,{point,abruptChildDeathObserved:true,beforeRecovery,
   afterRecovery:beforeRecovery==='cancelled'?'cancelled':'interrupted',seedPreserved:true,
   latePublicationAbsent:true,recoveryIdempotent:true,automaticReplay:false,productionIntegrated:false,operationsEnabled:false});
  console.log('NEGRESCO_CORE_CANCEL_CRASH',JSON.stringify(r));
 });
}
test('unsupported cancellation checkpoint refused',async()=>{await assert.rejects(runFixtureCancellationCrashTrial('arbitrary'),/REFUSED/);});
