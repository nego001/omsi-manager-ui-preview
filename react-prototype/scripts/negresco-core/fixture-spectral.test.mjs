import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeFixtureSpectrum} from '../../src/sound-spectral-core.mjs';
import {processDspSamples} from '../../src/sound-dsp-core.mjs';
const rate=8192,n=1024;
const tone=(hz,amp=16384,count=4096)=>Array.from({length:count},(_,i)=>Math.round(amp*Math.sin(2*Math.PI*hz*i/rate)));
const analyze=(samples,patch={})=>analyzeFixtureSpectrum({samples,rate,channels:1,channel:0,fftSize:n,...patch});
test('Hann FFT recovers bin-centered sinusoid and calibrated amplitude with 50 percent overlap',()=>{
 const a=analyze(tone(512));
 assert.equal(a.binSpacingHz,8);assert.equal(a.frameCount,7);assert.equal(a.hopSize,512);
 assert.equal(a.dominantBin.hz,512);assert.ok(Math.abs(a.dominantBin.dbfs+6.0206)<.002);
 assert.equal(a.coveredSamples,4096);assert.equal(a.uncoveredTailSamples,0);assert.equal(a.operationsEnabled,false);
});
test('FFT matches direct windowed DFT at selected bins including DC and Nyquist',()=>{
 const samples=Array.from({length:n},(_,i)=>Math.round(3000+10000*Math.sin(2*Math.PI*37*i/n)+1000*(i%2?-1:1)));
 const a=analyze(samples);
 for(const k of [0,1,36,37,38,100,512]){
  let re=0,im=0;
  for(let i=0;i<n;i++){const x=samples[i]/32768*(.5-.5*Math.cos(2*Math.PI*i/n)),w=2*Math.PI*k*i/n;re+=x*Math.cos(w);im-=x*Math.sin(w);}
  const amp=Math.hypot(re,im)*(k===0||k===n/2?1:2)/(n/2),db=amp>0?Math.max(-120,20*Math.log10(amp)):-120;
  assert.ok(Math.abs(a.spectrum[k].dbfs-db)<1e-7);
 }
});
test('STFT distinguishes time-local tones, stereo channels and discarded tail',()=>{
 const left=[...tone(256,12000,2048),...tone(1024,12000,2049)],right=tone(1536,12000,4097);
 const samples=left.flatMap((v,i)=>[v,right[i]]),a=analyze(samples,{channels:2}),b=analyze(samples,{channels:2,channel:1});
 assert.equal(a.uncoveredTailSamples,1);assert.equal(b.dominantBin.hz,1536);
 assert.ok(a.frames[0].dbfs[32]>a.frames[0].dbfs[128]+50);
 assert.ok(a.frames.at(-1).dbfs[128]>a.frames.at(-1).dbfs[32]+50);
 assert.equal(analyze(Array(4096).fill(0)).dominantBin,null);
});
test('spectral comparison measures DSP filter attenuation and refuses invalid inputs',()=>{
 const samples=tone(2048),before=analyze(samples);
 const d=processDspSamples({samples,rate,channels:1,chain:[{type:'lowpass',hz:256,q:.707}],ceilingDb:0});
 const after=analyze(d.outputSamples);assert.ok(after.spectrum[256].dbfs<before.spectrum[256].dbfs-30);
 for(const patch of [{fftSize:1000},{rate:Infinity},{channel:2},{samples:Array(4096)},{samples:[NaN]},{samples:Array(32769).fill(0)}])
  assert.throws(()=>analyze(samples,patch),/FIXTURE_SPECTRUM_REFUSED/);
 let called=false;const bad=[...samples];Object.defineProperty(bad,'0',{get(){called=true;return 1;}});assert.throws(()=>analyze(bad),/FIXTURE_SPECTRUM_REFUSED/);assert.equal(called,false);
});
test('DSP quantization canonicalizes negative zero to match PCM16 integer representation',()=>{
 const a=processDspSamples({samples:[-1,1,0],rate:44100,channels:1,chain:[{type:'gain',db:-24}],ceilingDb:0});
 assert.deepEqual(a.outputSamples,[0,0,0]);assert.ok(a.outputSamples.every(x=>!Object.is(x,-0)));
});
