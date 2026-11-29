import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const EXPECTED_TITLES=Object.freeze([
 'runtime preview starts with six missing domains and no runtime connection',
 'runtime preview changes synthetic scenario without granting real authority',
 'resource preview never invents telemetry and preserves the blocked state',
 'resource cards fit narrow and wide panels and capture synthetic previews',
 'synthetic event timeline filters severity without changing sequence or granting authority',
 'timeline replaces scenarios and preserves fail-closed evidence at responsive widths',
 'synthetic report reconciles all domains without claiming verification',
 'report compares scenario declarations and resets reference on scenario change',
 'dashboard keyboard navigation exposes only the selected panel and retains the global safety state',
 'dashboard keeps local tab state across navigation and resets scenario-specific controls',
 'reader quality audit checks contrast and text size across all scenario panels',
 'reader quality audit checks control dimensions and horizontal containment',
 'reader quality audit checks focus visibility and tab relationships',
 'reader dashboard repeated tab navigation preserves mounted panels and bounded DOM',
 'reader dashboard repeated scenario changes reset local state without accumulating events',
 'reader final report reconciles every ordered scenario pair without authorization',
 'reader synthetic controls do not request network data download or change browser storage'
]);
const fail=code=>{throw Error('READER_VISUAL_REPORT_'+code);};
export function verifyReaderVisualReport(report){
 if(!report||typeof report!=='object'||!Array.isArray(report.suites)||!Array.isArray(report.errors)||report.errors.length!==0)fail('SCHEMA_OR_ERRORS');
 const stats=report.stats;
 if(!stats||stats.expected!==EXPECTED_TITLES.length||stats.unexpected!==0||stats.flaky!==0||stats.skipped!==0)fail('COUNTS');
 const specs=[];
 const walk=suite=>{
  if(!suite||typeof suite!=='object')fail('SUITE');
  if(suite.specs!==undefined&&!Array.isArray(suite.specs))fail('SUITE');
  if(suite.suites!==undefined&&!Array.isArray(suite.suites))fail('SUITE');
  specs.push(...(suite.specs||[]));
  for(const nested of suite.suites||[])walk(nested);
 };
 for(const suite of report.suites)walk(suite);
 if(specs.length!==EXPECTED_TITLES.length)fail('SPEC_COUNT');
 const seen=new Set();
 for(const spec of specs){
  if(!spec||!EXPECTED_TITLES.includes(spec.title)||seen.has(spec.title)||typeof spec.file!=='string'||spec.file.replaceAll('\\','/').split('/').at(-1)!=='synthetic-runtime-evidence-ui.spec.ts')fail('SPEC_IDENTITY');
  seen.add(spec.title);
  if(spec.ok!==true||!Array.isArray(spec.tests)||spec.tests.length!==1)fail('SPEC_OUTCOME');
  const test=spec.tests[0];
  if(test.projectName!=='chromium'||test.expectedStatus!=='passed'||test.status!=='expected'||!Array.isArray(test.results)||test.results.length!==1)fail('TEST_OUTCOME');
  if(test.results[0].status!=='passed'||test.results[0].retry!==0)fail('ATTEMPT');
 }
 return {schema:1,scope:'synthetic-reader-browser-only',passed:seen.size,failed:0,skipped:0,flaky:0,operationalAuthorization:false,nativeIsolationVerified:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const path=process.argv[2];
 if(!path)fail('PATH_REQUIRED');
 const result=verifyReaderVisualReport(JSON.parse(readFileSync(path,'utf8')));
 console.log('READER_VISUAL_CONTRACTS_VERIFIED',JSON.stringify(result));
}
