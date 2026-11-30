import test from 'node:test';
import assert from 'node:assert/strict';
import {processDspSamples,linearDspResponse} from '../../src/sound-dsp-core.mjs';
import {processFixtureDsp} from '../negresco-reader/fixture-dsp.mjs';
import {makeDspFixture,buildFixtureDspPreview} from '../fixture-dsp-preview.mjs';
test('shared numeric DSP matches PCM wrapper byte for byte for all presets',()=>{
 const b=makeDspFixture(),p=buildFixtureDspPreview();
 for(const preset of p.modes){
  const chain=preset.stages.map(s=>s.settings);
  const a=processDspSamples({samples:p.samples,rate:p.sampleRate,channels:p.channels,chain,ceilingDb:preset.ceilingDb});
  const w=processFixtureDsp({scope:'synthetic-fixture',path:'Sound/dsp-fixture.wav',bytes:b,chain,ceilingDb:preset.ceilingDb});
  assert.deepEqual(a.outputSamples,Array.from({length:(w.bytes.length-44)/2},(_,i)=>w.bytes.readInt16LE(44+2*i)));
  assert.deepEqual(a.outputMetrics,w.outputMetrics);assert.equal(a.operationsEnabled,false);
 }
});
test('linear response is unity for bypass, gain is flat, and biquad response follows filter behavior',()=>{
 const rate=44100,flat=linearDspResponse([],rate),gain=linearDspResponse([{type:'gain',db:6}],rate);
 assert.ok(flat.every(p=>Math.abs(p.db)<1e-10));assert.ok(gain.every(p=>Math.abs(p.db-6)<1e-10));
 const low=linearDspResponse([{type:'lowpass',hz:800,q:.707}],rate);
 assert.ok(low[0].db>-.1);assert.ok(low.at(-1).db< -40);
 const high=linearDspResponse([{type:'highpass',hz:800,q:.707}],rate);
 assert.ok(high[0].db< -50);assert.ok(high.at(-1).db>-.1);
 const eq=linearDspResponse([{type:'peaking',hz:1000,q:1,db:6}],rate);
 assert.ok(Math.max(...eq.map(p=>p.db))>5.9);
 assert.deepEqual(linearDspResponse([{type:'compressor',thresholdDb:-18,ratio:4,attackMs:5,releaseMs:80}],rate),flat);
});
test('live DSP rejects malformed numeric arrays and preserves original samples',()=>{
 const input={samples:[0,1000,-1000,32767],rate:44100,channels:2,chain:[{type:'gain',db:12}],ceilingDb:-1};
 const before=[...input.samples],a=processDspSamples(input);
 assert.deepEqual(input.samples,before);assert.ok(a.outputMetrics.peak<=a.ceilingSample/32768);
 for(const patch of [{samples:[NaN,1]},{samples:Array(2)},{samples:[1.2,2]},{channels:3},{rate:Infinity},{chain:[{type:'gain',db:30}]}])assert.throws(()=>processDspSamples({...input,...patch}),/FIXTURE_DSP_REFUSED/);
 let called=false;const samples=[1,2];Object.defineProperty(samples,'0',{get(){called=true;return 1;}});assert.throws(()=>processDspSamples({...input,samples}),/FIXTURE_DSP_REFUSED/);assert.equal(called,false);
});
