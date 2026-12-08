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
export const EXPECTED_LIBRARY_TITLES=Object.freeze([
 "fixture library preview filters and pages without operational actions",
 "fixture library preview preserves group uncertainty and page boundaries",
 "details show both synthetic analyses without resolving their disagreement",
 "comparison shows actual directional rule and evidence changes in both directions",
 "persisted demonstration labels migrated history as a lower bound, not live storage",
 "library opens the same selected snapshot in shared history diagnostics",
 "controlled OMSI corpus distinguishes missing and unreadable dependencies by variant",
 "controlled corpus opens its own shared diagnostic and restores selected variant",
 "SCS corpus preserves game uncertainty and shared diagnostic identity by root",
 "review checklist remains non executable after all corpus findings are reviewed",
 "workspace rehearsal shows distinct derivative and permits only discarding the preview",
 "studio resource inspector filters parsed and unreadable assets without authorizing edits",
 "texture editor previews independently calculated BMP pixels without enabling save",
 "sound editor compares PCM16 amplitude and limits peak without enabling save",
 "professional DSP rack shows ordered calculated effects and keeps export blocked",
 "interactive DSP controls recalculate linear response and actual sample meters",
 "spectral analyzer follows live DSP and switches FFT resolution and channel",
 "restoration laboratory compares reference SNR and restores exact bypass",
 "multitrack mixer recalculates master and respects mute solo and reset",
 "loop editor recalculates crossfade period and playback rate without enabling export",
 "independent time pitch editor compares duration and measured spectral peak",
 "engine designer computes RPM load layer envelopes and keeps export blocked",
 "vehicle environment renders scheduled events and changes listener perspective",
 "spatial laboratory recalculates radial Doppler and reflection energy",
 "OMSI configuration studio edits layer gain, conditions and draft independently",
 "local sound workspace imports explicitly selected PCM WAV and processes a real file input",
 "local sound workspace exports complete PCM WAV derivative without touching selected source",
 "local sound workspace displays actual waveform and selects frame aligned ranges",
 "local sound workspace creates and auditions independent range edits without changing the original",
 "local full WAV effects rack applies enabled filters and invalidates stale derivative",
 "local spectrum compares imported and processed WAV frequencies and measured levels",
 "local multitrack mixes independent WAV files and exports a stereo derivative",
 "local WAV edit history accumulates changes and restores exact undo redo derivatives",
 "dedicated Sound Studio preserves local edit and multitrack sessions across tool and app navigation",
 "local OMSI inspector reads selected CFG references without resolving paths or executing commands",
 "local OMSI dependency resolver verifies selected folder CFG identity and matched WAV bytes",
 "local OMSI RPM designer evaluates verified loop layers and blocks conditional audition",
 "local OMSI configuration editor drafts numeric layer changes and preserves opaque original text",
 "local OMSI event bench evaluates manual trigger conditions and prepares verified one shot WAVs",
 "local OMSI export preserves legacy bytes and downloads independent verified candidate and backup",
 "local vehicle audio inventory scans explicitly selected WAVs and filters files outside the selected CFG",
 "local advanced WAV loop searches bounded points and exports independent circular crossfade",
 "local RPM transition analyzer measures prepared layers and enables attenuation-only audition",
 "local WAV spectral restoration captures explicit noise profile and exports separate treated range",
 "local WAV repair treats isolated impulses and exports independent bounded selection",
 "local adaptive EQ suggests sampled peaks and applies only explicitly selected cuts",
 "local intelligent normalization respects linked gain peak ceiling and browser copy",
 "local time pitch transforms selected PCM with independent duration and browser derivative",
 "local batch WAV processes sequential copies and isolates invalid input",
 "local openOMSI discovery imports bounded observation without runtime authorization",
 "local vehicle audio map links BUS CFG WAV and declared variables without script execution"
]);
function verifyReport(report,titles,file,scope){
 if(!report||typeof report!=='object'||!Array.isArray(report.suites)||!Array.isArray(report.errors)||report.errors.length!==0)fail('SCHEMA_OR_ERRORS');
 const stats=report.stats;
 if(!stats||stats.expected!==titles.length||stats.unexpected!==0||stats.flaky!==0||stats.skipped!==0)fail('COUNTS');
 const specs=[];
 const walk=suite=>{
  if(!suite||typeof suite!=='object')fail('SUITE');
  if(suite.specs!==undefined&&!Array.isArray(suite.specs))fail('SUITE');
  if(suite.suites!==undefined&&!Array.isArray(suite.suites))fail('SUITE');
  specs.push(...(suite.specs||[]));
  for(const nested of suite.suites||[])walk(nested);
 };
 for(const suite of report.suites)walk(suite);
 if(specs.length!==titles.length)fail('SPEC_COUNT');
 const seen=new Set();
 for(const spec of specs){
  if(!spec||!titles.includes(spec.title)||seen.has(spec.title)||typeof spec.file!=='string'||spec.file.replaceAll('\\','/').split('/').at(-1)!==file)fail('SPEC_IDENTITY');
  seen.add(spec.title);
  if(spec.ok!==true||!Array.isArray(spec.tests)||spec.tests.length!==1)fail('SPEC_OUTCOME');
  const test=spec.tests[0];
  if(test.projectName!=='chromium'||test.expectedStatus!=='passed'||test.status!=='expected'||!Array.isArray(test.results)||test.results.length!==1)fail('TEST_OUTCOME');
  if(test.results[0].status!=='passed'||test.results[0].retry!==0)fail('ATTEMPT');
 }
 return {schema:1,scope,passed:seen.size,failed:0,skipped:0,flaky:0,operationalAuthorization:false,nativeIsolationVerified:false};
}
export function verifyReaderVisualReport(report){
 return verifyReport(report,EXPECTED_TITLES,'synthetic-runtime-evidence-ui.spec.ts','synthetic-reader-browser-only');
}
export function verifyLibraryVisualReport(report){
 return verifyReport(report,EXPECTED_LIBRARY_TITLES,'fixture-library-preview.spec.ts','synthetic-library-browser-only');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const path=process.argv[2];
 if(!path)fail('PATH_REQUIRED');
 const mode=process.argv[3]??'reader';
 if(!['reader','library'].includes(mode)||process.argv.length>4)fail('MODE');
 const verify=mode==='library'?verifyLibraryVisualReport:verifyReaderVisualReport;
 const result=verify(JSON.parse(readFileSync(path,'utf8')));
 console.log(mode==='library'?'LIBRARY_VISUAL_CONTRACTS_VERIFIED':'READER_VISUAL_CONTRACTS_VERIFIED',JSON.stringify(result));
}
