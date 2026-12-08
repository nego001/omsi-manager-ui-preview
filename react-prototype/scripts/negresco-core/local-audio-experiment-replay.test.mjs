import test from 'node:test';import assert from 'node:assert/strict';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {experimentTrials,runAudioExperiment,parseAudioExperimentReport,replayAudioExperiment} from '../../src/local-audio-experiments.mjs';
function wav(){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(25000*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
const req=()=>({trials:experimentTrials('headroom',48000),maxRackVisits:24000000,maxElapsedMs:30000});
test('AI07.06B fresh replay reproduces exact hashes and measured results without approval',async()=>{
 const source=wav(),report=await runAudioExperiment(source,req()),raw=JSON.stringify(report),parsed=parseAudioExperimentReport(raw,source);
 assert.ok(Object.isFrozen(parsed.results[0].before.warnings));const replay=await replayAudioExperiment(source,raw);
 assert.equal(replay.state,'reproduced');assert.equal(replay.matchedCount,3);assert.ok(replay.rows.every(r=>r.outputHashMatches&&r.measurementsMatch));assert.equal(replay.approvalGranted,false);assert.equal(replay.independentImplementationVerified,false);assert.equal(replay.referenceOriginAuthenticated,false);
});
test('AI07.06B plausible but altered output hash is distinguished from matching measurements',async()=>{
 const source=wav(),report=JSON.parse(JSON.stringify(await runAudioExperiment(source,req())));
 report.results[0].outputSha256='a'.repeat(64);const r=await replayAudioExperiment(source,JSON.stringify(report));assert.equal(r.state,'diverged');assert.equal(r.matchedCount,2);assert.equal(r.rows[0].outputHashMatches,false);assert.equal(r.rows[0].measurementsMatch,true);
 report.results[1].after.rms/=2;const row=report.results[1];row.delta.rmsDb=20*Math.log10(row.after.rms/row.before.rms);const d=await replayAudioExperiment(source,JSON.stringify(report));assert.equal(d.rows[1].outputHashMatches,true);assert.equal(d.rows[1].measurementsMatch,false);
});
test('AI07.06B foreign source, changed specification identity and invalid report refuse replay',async()=>{
 const source=wav(),report=JSON.parse(JSON.stringify(await runAudioExperiment(source,req()))),raw=JSON.stringify(report),other=source.slice(0);new DataView(other).setInt16(44,123,true);
 await assert.rejects(replayAudioExperiment(other,raw),/REFUSED/);
 await assert.rejects(replayAudioExperiment(source,JSON.stringify({...report,specSha256:'a'.repeat(64)})),/REFUSED/);
 for(const invalid of [{...report,state:'cancelled'},{...report,approvalGranted:true},{...report,results:[]},{...report,spec:{...report.spec,maxRackVisits:1}},{...report,execute:true}])assert.throws(()=>parseAudioExperimentReport(JSON.stringify(invalid),source),/REFUSED/);
 assert.throws(()=>parseAudioExperimentReport('x'.repeat(65537),source),/REFUSED/);
});
test('AI07.06B cancellation cannot publish successful verification',async()=>{
 const source=wav(),raw=JSON.stringify(await runAudioExperiment(source,req())),c=new AbortController();c.abort();await assert.rejects(replayAudioExperiment(source,raw,{signal:c.signal}),/CANCELLED/);
});
