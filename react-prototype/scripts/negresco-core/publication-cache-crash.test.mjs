import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runFixtureCacheCrashTrial} from './publication.mjs';
for(const point of ['cache-after-publication','cache-insert-before-commit','cache-insert-after-commit','cache-conflict-before-commit','cache-conflict-after-commit']){
 test('actual V4 cache process death at '+point,{timeout:25000},async()=>{
  const r=await runFixtureCacheCrashTrial(point);
  const inserted=point==='cache-insert-after-commit',disabled=point==='cache-conflict-after-commit';
  assert.deepEqual(r,{point,abruptChildDeathObserved:true,publicationPreserved:true,
   cacheEntries:disabled?0:inserted?2:1,cacheDisabled:disabled,cacheInsertionCommitted:inserted,
   noAutomaticReplay:true,recoveryIdempotent:true,powerLossCertified:false,productionIntegrated:false,operationsEnabled:false});
  console.log('NEGRESCO_CORE_CACHE_CRASH',JSON.stringify(r));
 });
}
test('unsupported cache crash checkpoint refused',async()=>{await assert.rejects(runFixtureCacheCrashTrial('arbitrary'),/REFUSED/);});
