import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runFixturePublicationCrashTrial} from './publication.mjs';
for(const point of ['queued','running','after-snapshot-insert','after-completion-event','after-commit']){
 test('actual SQLite process death at '+point,{timeout:25000},async()=>{
  const result=await runFixturePublicationCrashTrial(point);
  const committed=point==='after-commit';
  assert.deepEqual(result,{point,abruptChildDeathObserved:true,seedPreserved:true,
   targetCommitted:committed,targetState:committed?'completed':'interrupted',
   snapshotCount:committed?2:1,publicationCount:committed?2:1,
   recoveryIdempotent:true,automaticReplay:false,powerLossCertified:false,
   productionIntegrated:false,operationsEnabled:false});
  console.log('NEGRESCO_CORE_CRASH_TRIAL',JSON.stringify(result));
 });
}
test('crash trial refuses unsupported point or caller path',async()=>{
 for(const invalid of [null,'../publication.sqlite','before-start',{},'SIGTERM'])
  await assert.rejects(runFixturePublicationCrashTrial(invalid),/REFUSED/);
});
