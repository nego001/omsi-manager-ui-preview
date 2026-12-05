import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {experimentTrials,defineAudioExperiment,runAudioExperiment,EXPERIMENT_MAX_RACK_VISITS,EXPERIMENT_MAX_MS} from '../../src/local-audio-experiments.mjs';
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
function wav(){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(25000*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
const req=(suite='headroom')=>({trials:experimentTrials(suite,48000),maxRackVisits:EXPERIMENT_MAX_RACK_VISITS,maxElapsedMs:EXPERIMENT_MAX_MS});
test('AI07.06A deterministic specification and explicit budget refuse excess and invalid trials',()=>{
 const bytes=wav(),request=req('tone-study'),s=defineAudioExperiment(bytes,request);assert.equal(s.trials.length,6);assert.equal(s.estimatedRackVisits,1152000);assert.ok(Object.isFrozen(s.trials));assert.throws(()=>defineAudioExperiment(bytes,{...request,maxRackVisits:1}),/REFUSED/);assert.throws(()=>defineAudioExperiment(bytes,{...request,maxElapsedMs:30001}),/REFUSED/);assert.throws(()=>defineAudioExperiment(bytes,{...request,trials:[request.trials[0],request.trials[0]]}),/REFUSED/);assert.throws(()=>defineAudioExperiment(bytes,{...request,trials:[{goal:'shell',parameters:{}}]}),/REFUSED/);
});
test('AI07.06A real sequential DSP hashes reproduce and carry no approval or derivative bytes',async()=>{
 const source=wav(),request=req('headroom'),a=await runAudioExperiment(source,request),b=await runAudioExperiment(source,request);assert.equal(a.state,'complete');assert.equal(a.specSha256,b.specSha256);assert.equal(a.inputSha256,hash(source));assert.deepEqual(a.results,b.results);assert.equal(a.results.length,3);assert.equal(a.approvalGranted,false);assert.equal(a.hardResourceLimitsEnforced,false);
 const s=createAudioEngineeringSession(source);for(const r of a.results){const p=await s.prepare(r.goal,{parameters:r.parameters});assert.equal(p.outputSha256,r.outputSha256);s.cancel();}assert.ok(!JSON.stringify(a).includes('"bytes"'));
});
test('AI07.06A cancellation discards results and leaves source unchanged',async()=>{
 const source=wav(),before=hash(source),c=new AbortController(),run=runAudioExperiment(source,req('tone-study'),{signal:c.signal});c.abort();const r=await run;assert.equal(r.state,'cancelled');assert.deepEqual(r.results,[]);assert.equal(hash(source),before);await assert.rejects(runAudioExperiment(source,req(),{signal:c.signal}),/CANCELLED/);
});
test('AI07.06A changed input invalidates entire experiment even when trial snapshot completes',async()=>{
 const source=wav(),run=runAudioExperiment(source,req());new DataView(source).setInt16(44,123,true);const r=await run;assert.equal(r.state,'source-changed');assert.deepEqual(r.results,[]);assert.equal(r.approvalGranted,false);
});
