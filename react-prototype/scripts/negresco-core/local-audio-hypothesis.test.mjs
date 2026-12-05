import test from 'node:test';import assert from 'node:assert/strict';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {defineAudioHypothesis,runAudioHypothesis} from '../../src/local-audio-hypothesis.mjs';
import {replayAudioExperiment} from '../../src/local-audio-experiments.mjs';
function wav(amplitude=30000){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(amplitude*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
const req=(extra={})=>({goal:'peak-headroom',parameters:{targetDb:-6},criterion:'min-peak',maxRackVisits:24000000,maxElapsedMs:30000,...extra});
test('AI07.06C real measurements drive bounded novel refinement, not automatic approval',async()=>{
 const source=wav(),r=await runAudioHypothesis(source,req());assert.equal(r.state,'complete');assert.equal(r.rounds.length,2);assert.equal(r.results.length,5);assert.equal(r.estimatedRackVisitsUsed,960000);assert.equal(r.stopReason,'round-limit-improved');assert.equal(r.approvalGranted,false);assert.equal(r.automaticSelection,false);
 const initial=r.results.filter(x=>x.round===1);assert.ok(Math.min(...r.results.filter(x=>x.round===2).map(x=>x.after.peak))<Math.min(...initial.map(x=>x.after.peak)));
 assert.equal(new Set(r.results.map(x=>JSON.stringify(x.parameters))).size,5);
 for(const round of r.rounds){const replay=await replayAudioExperiment(source,JSON.stringify(round.report));assert.equal(replay.state,'reproduced');}
});
test('AI07.06C exact metric floor and insufficient cumulative budget stop without speculative work',async()=>{
 const silent=await runAudioHypothesis(wav(0),req());assert.equal(silent.rounds.length,1);assert.equal(silent.stopReason,'objective-floor');assert.equal(silent.leaders.length,3);
 const bounded=await runAudioHypothesis(wav(),req({maxRackVisits:576000}));assert.equal(bounded.state,'complete');assert.equal(bounded.stopReason,'rack-budget');assert.equal(bounded.rounds.length,1);assert.equal(bounded.estimatedRackVisitsUsed,576000);
});
test('AI07.06C invalid goals, criteria, bounds and unknown request fields refuse',()=>{
 const source=wav();for(const r of [req({criterion:'best-sound'}),req({maxRackVisits:1}),req({maxElapsedMs:30001}),req({goal:'shell'}),{...req(),execute:true}])assert.throws(()=>defineAudioHypothesis(source,r),/REFUSED/);
});
test('AI07.06C cancelled and changed source runs publish no partial evidence',async()=>{
 const source=wav(),c=new AbortController(),pending=runAudioHypothesis(source,req(),{signal:c.signal});c.abort();const a=await pending;assert.equal(a.state,'interrupted');assert.equal(a.stopReason,'cancelled');assert.deepEqual(a.results,[]);assert.deepEqual(a.rounds,[]);
 const changed=runAudioHypothesis(source,req());new DataView(source).setInt16(44,123,true);const b=await changed;assert.equal(b.stopReason,'source-changed');assert.deepEqual(b.leaders,[]);assert.deepEqual(b.results,[]);
});
