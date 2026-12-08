import test from 'node:test';
import assert from 'node:assert/strict';
import {transformFixtureTimePitch} from '../../src/sound-time-pitch-core.mjs';
import {analyzeFixtureSpectrum} from '../../src/sound-spectral-core.mjs';
const rate=8192,tone=Array.from({length:4096},(_,i)=>Math.round(10000*Math.sin(2*Math.PI*256*i/rate))||0);
const run=(samples,mode,amount,patch={})=>transformFixtureTimePitch({scope:'synthetic-fixture',samples,rate,channels:1,mode,amount,...patch});
const peak=samples=>analyzeFixtureSpectrum({samples,rate,channels:1,channel:0,fftSize:1024}).dominantBin;
test('time stretch changes duration while preserving dominant bin of controlled periodic tone',()=>{
 for(const factor of [.5,1.5,2]){
  const r=run(tone,'stretch',factor);assert.equal(r.outputFrames,4096*factor);assert.equal(peak(r.samples).hz,256);
  assert.ok(peak(r.samples).dbfs> -15);assert.ok(r.maximumAlignmentOffset<=128);assert.equal(r.pitchPreservationVerified,false);
 }
});
test('pitch shift raises and lowers controlled tone by octave while preserving exact duration',()=>{
 for(const [shift,hz] of [[12,512],[-12,128]]){
  const r=run(tone,'pitch',shift);assert.equal(r.outputFrames,4096);assert.equal(peak(r.samples).hz,hz);
  assert.ok(peak(r.samples).dbfs> -15);assert.equal(r.periodicResamplerUsed,true);assert.equal(r.perceptualQualityVerified,false);
 }
});
test('time and pitch identity preserve PCM samples including negative rail',()=>{
 const input=[...tone];input[0]=-32768;const before=input.slice();
 for(const [mode,amount] of [['stretch',1],['pitch',0]]){const r=run(input,mode,amount);assert.deepEqual(r.samples,before);assert.equal(r.segments,0);assert.equal(r.operationsEnabled,false);}
 assert.deepEqual(input,before);
});
test('linked stereo WSOLA preserves channel separation and silence',()=>{
 const s=tone.flatMap(v=>[v,0]),r=run(s,'stretch',1.5,{channels:2});
 assert.equal(r.samples.length,12288);assert.ok(r.samples.every((v,i)=>i%2===0||v===0));
 const z=run(Array(4096).fill(0),'pitch',7);assert.ok(z.samples.every(v=>v===0));
});
test('time pitch processing refuses invalid scope, bounds, and accessor data',()=>{
 for(const p of [{scope:'real-mod'},{amount:NaN},{amount:2.1},{channels:3},{samples:Array(4096)},{samples:Array(8193).fill(0)},{mode:'unknown'}])assert.throws(()=>run(tone,'stretch',1,p),/FIXTURE_TIME_PITCH_REFUSED/);
 let called=false;const bad=tone.slice();Object.defineProperty(bad,'0',{get(){called=true;return 0;}});
 assert.throws(()=>run(bad,'pitch',0),/FIXTURE_TIME_PITCH_REFUSED/);assert.equal(called,false);
});
