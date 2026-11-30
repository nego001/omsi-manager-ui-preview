import test from 'node:test';
import assert from 'node:assert/strict';
import {benchmarkFixtureDsp as bench} from '../negresco-reader/fixture-dsp-benchmark.mjs';
const input={scope:'synthetic-fixture',frames:4096,iterations:3};
test('SS09.1 benchmark measures the actual DSP and spectrum engines with repeatable digests',t=>{
 const r=bench(input);
 for(const s of [r.dsp,r.spectrum]){
  assert.equal(s.iterations,3);assert.equal(s.frames,4096);
  assert.ok(s.wall.minMs>0&&s.wall.minMs<=s.wall.medianMs&&s.wall.medianMs<=s.wall.p95Ms&&s.wall.p95Ms<=s.wall.maxMs);
  assert.ok(s.cpu.minMs>=0&&s.observedProcessRssBytes>0);
  assert.ok(Math.abs(s.framesPerSecond*s.wall.medianMs-4096000)<1e-6);
  assert.ok(Math.abs(s.realtimeFactor-s.framesPerSecond/48000)<1e-10);
  assert.match(s.resultDigest,/^[a-f0-9]{64}$/);assert.equal(s.sameRunnerRepeatabilityVerified,true);
 }
 assert.notEqual(r.dsp.resultDigest,r.spectrum.resultDigest);assert.equal(r.sourceUnchanged,true);
 t.diagnostic('SS09_1_OBSERVATION '+JSON.stringify(r));
});
test('SS09.1 benchmark does not promote observational timing into release gates',()=>{
 const r=bench(input);
 for(const k of ['timingThresholdEnforced','peakMemoryMeasured','crossHostEquivalenceVerified','realAudioProcessed','audioPlayed','operationsEnabled'])assert.equal(r[k],false);
 for(const o of [r,r.environment,r.dsp,r.dsp.wall,r.dsp.cpu,r.spectrum])assert.ok(Object.isFrozen(o));
});
test('SS09.1 refuses unbounded or real workloads and accessor inputs',()=>{
 let called=false;const trap={...input,get frames(){called=true;return 4096;}};
 for(const x of [trap,{...input,frames:65536},{...input,iterations:2},{...input,iterations:10},{...input,scope:'real-mod'},null])assert.throws(()=>bench(x),/FIXTURE_DSP_BENCHMARK_REFUSED/);
 assert.equal(called,false);
});
