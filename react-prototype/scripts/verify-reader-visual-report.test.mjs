import test from 'node:test';
import assert from 'node:assert/strict';
import {EXPECTED_TITLES,verifyReaderVisualReport,EXPECTED_LIBRARY_TITLES,verifyLibraryVisualReport} from './verify-reader-visual-report.mjs';

const valid=()=>({errors:[],stats:{expected:EXPECTED_TITLES.length,unexpected:0,flaky:0,skipped:0},suites:[{specs:EXPECTED_TITLES.map(title=>({title,file:'synthetic-runtime-evidence-ui.spec.ts',ok:true,tests:[{projectName:'chromium',expectedStatus:'passed',status:'expected',results:[{status:'passed',retry:0}]}]}))}]});
const specs=r=>r.suites[0].specs;
test('exact Reader visual passes never grant native authorization',()=>{
 assert.deepEqual(verifyReaderVisualReport(valid()),{schema:1,scope:'synthetic-reader-browser-only',passed:EXPECTED_TITLES.length,failed:0,skipped:0,flaky:0,operationalAuthorization:false,nativeIsolationVerified:false});
});
for(const [name,mutate] of [
 ['missing spec',r=>specs(r).pop()],
 ['duplicate spec',r=>{specs(r)[1].title=specs(r)[0].title;}],
 ['wrong file',r=>{specs(r)[0].file='other.spec.ts';}],
 ['wrong project',r=>{specs(r)[0].tests[0].projectName='other';}],
 ['skipped aggregate',r=>{r.stats.skipped=1;}],
 ['flaky aggregate',r=>{r.stats.flaky=1;}],
 ['failed aggregate',r=>{r.stats.unexpected=1;}],
 ['expected failure',r=>{specs(r)[0].tests[0].expectedStatus='failed';}],
 ['retry',r=>{specs(r)[0].tests[0].results[0].retry=1;}],
 ['extra attempt',r=>{specs(r)[0].tests[0].results.push({status:'passed',retry:1});}],
 ['failed result',r=>{specs(r)[0].tests[0].results[0].status='failed';}],
 ['global error',r=>{r.errors.push({message:'failure'});}]
]){
 test('rejects '+name,()=>{const r=valid();mutate(r);assert.throws(()=>verifyReaderVisualReport(r),/READER_VISUAL_REPORT_/);});
}

test('library report admission requires exact thirty-eight browser contracts and rejects substitute Reader suite',()=>{
 const library=()=>({errors:[],stats:{expected:EXPECTED_LIBRARY_TITLES.length,unexpected:0,flaky:0,skipped:0},suites:[{specs:EXPECTED_LIBRARY_TITLES.map(title=>({title,file:'tests/fixture-library-preview.spec.ts',ok:true,tests:[{projectName:'chromium',expectedStatus:'passed',status:'expected',results:[{status:'passed',retry:0}]}]}))}]});
 assert.deepEqual(verifyLibraryVisualReport(library()),{schema:1,scope:'synthetic-library-browser-only',passed:38,failed:0,skipped:0,flaky:0,operationalAuthorization:false,nativeIsolationVerified:false});
 assert.throws(()=>verifyLibraryVisualReport(valid()),/READER_VISUAL_REPORT_/);
 assert.throws(()=>verifyReaderVisualReport(library()),/READER_VISUAL_REPORT_/);
 for(const mutate of [
  r=>specs(r).pop(),r=>{specs(r)[1].title=specs(r)[0].title;},
  r=>{specs(r)[0].file='other.spec.ts';},r=>{specs(r)[0].tests[0].projectName='firefox';},
  r=>{r.stats.skipped=1;},r=>{r.stats.flaky=1;},r=>{r.stats.unexpected=1;},
  r=>{specs(r)[0].tests[0].expectedStatus='failed';},r=>{specs(r)[0].tests[0].results[0].retry=1;},
  r=>{specs(r)[0].tests[0].results.push({status:'passed',retry:1});},
  r=>{specs(r)[0].tests[0].results[0].status='failed';},r=>{r.errors.push({message:'failure'});}
 ]){const r=library();mutate(r);assert.throws(()=>verifyLibraryVisualReport(r),/READER_VISUAL_REPORT_/);}
});
