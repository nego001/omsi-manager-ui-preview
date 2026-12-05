import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFixtureSpatial} from '../../src/sound-spatial-core.mjs';
import {analyzeFixtureSpectrum} from '../../src/sound-spectral-core.mjs';
const rate=8192,tone=Array.from({length:8192},(_,i)=>Math.round(10000*Math.sin(2*Math.PI*512*i/rate))||0);
const run=(patch={})=>renderFixtureSpatial({scope:'synthetic-fixture',samples:tone,rate,distance:40,velocity:0,pan:0,wet:0,...patch});
test('radial delay follows emission time and measured Doppler shift for approaching and receding tones',()=>{
 for(const velocity of [-20,0,20]){
  const r=run({velocity}),start=Math.ceil(r.arrivalSeconds*rate)+512;
  const samples=Array.from({length:4096},(_,i)=>r.samples[(start+i)*2]);
  const s=analyzeFixtureSpectrum({samples,rate,channels:1,channel:0,fftSize:2048});
  assert.ok(Math.abs(s.dominantBin.hz-512*r.dopplerRatio)<=4);
  assert.equal(r.arrivalSeconds,40/343);assert.equal(r.operationsEnabled,false);
 }
});
test('static impulse propagation and early reflections have exact scheduled arrival offsets',()=>{
 const samples=Array(512).fill(0);samples[0]=10000;
 const r=run({samples,distance:343*256/rate,pan:-1,wet:1});
 assert.ok(r.samples.slice(0,512).every(v=>v===0));assert.ok(r.samples[512]>0);
 const [a,b,c]=r.reflectionDelays;
 for(const d of [a,b,c])assert.ok(r.samples[(256+d)*2+1]>0);
 assert.equal(r.samples[513],0);assert.equal(r.tailFrames,Math.ceil(.45*rate));assert.equal(r.tailTruncated,true);
});
test('dry hard pan and distance attenuation preserve expected channel and amplitude',()=>{
 const a=run({distance:10,pan:-1}),b=run({distance:20,pan:-1});
 assert.ok(a.samples.every((v,i)=>i%2===0||v===0));
 const peak=r=>Math.max(...r.samples.map(Math.abs));
 assert.ok(Math.abs(peak(b)/peak(a)-.5)<.01);assert.equal(a.wetRms,0);
 assert.equal(a.tailFrames,0);
});
test('spatial feedback is bounded and deterministic, and invalid paths are refused',()=>{
 const r=run({wet:1,velocity:-10});assert.deepEqual(run({wet:1,velocity:-10}),r);
 assert.ok(r.samples.every(v=>Number.isInteger(v)&&Math.abs(v)<=29203));assert.ok(r.wetRms>0);
 assert.equal(r.physicalAcousticsVerified,false);assert.equal(r.aliasFreeVerified,false);
 for(const p of [{scope:'real-mod'},{velocity:-25,distance:1},{velocity:30},{wet:2},{pan:NaN},{samples:Array(512)},{rate:48000}])assert.throws(()=>run(p),/FIXTURE_SPATIAL_REFUSED/);
});
