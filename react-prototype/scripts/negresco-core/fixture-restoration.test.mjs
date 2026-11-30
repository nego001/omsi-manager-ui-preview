import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreFixtureAudio} from '../../src/sound-restoration-core.mjs';
import {createRestorationFixture,evaluateRestorationFixture} from '../../src/sound-restoration-fixture.mjs';
const f=createRestorationFixture();
const run=(samples,patch={})=>restoreFixtureAudio({scope:'synthetic-fixture',samples,rate:8192,noiseProfileFrames:1024,strength:1.5,declick:true,clickThreshold:11000,...patch});
test('restoration improves reference SNR on known periodic interference and isolated impulses',()=>{
 const e=evaluateRestorationFixture({strength:1.5,declick:true});
 assert.ok(e.improvementDb>5);assert.equal(e.result.frames,8192);assert.equal(e.result.profileWindows,3);
 assert.deepEqual(e.result.clicks.map(c=>c.sample),[3074,5122,7170]);
 assert.equal(e.result.qualityVerified,false);assert.equal(e.result.operationsEnabled,false);
 assert.deepEqual(createRestorationFixture(),f);
});
test('restoration bypass is bit exact and click-only treatment changes only detected impulses',()=>{
 const raw=run(f.noisy,{strength:0,declick:false});
 assert.deepEqual(raw.samples,f.noisy);assert.equal(raw.profileWindows,0);
 const clicks=run(f.noisy,{strength:0});
 assert.deepEqual(clicks.samples.map((v,i)=>v===f.noisy[i]?null:i).filter(v=>v!==null),[3074,5122,7170]);
});
test('spectral subtraction preserves silence and does not change frame count or exceed PCM16 bounds',()=>{
 const silence=Array(2048).fill(0),r=run(silence);
 assert.deepEqual(r.samples,silence);assert.equal(r.clicks.length,0);
 const a=run(f.noisy),b=run(f.noisy);assert.deepEqual(a,b);
 assert.ok(a.samples.every(x=>Number.isInteger(x)&&x>=-32767&&x<=32767));
});
test('rail detector distinguishes positive and negative saturation candidates without claiming clipping or restoration',()=>{
 const samples=[...Array(1024).fill(0),...f.rail],r=run(samples,{strength:0,declick:false});
 assert.equal(r.saturation.railSamples,9);
 assert.deepEqual(r.saturation.runs,[{start:1124,length:5,sign:1},{start:1224,length:4,sign:-1}]);
 assert.equal(r.saturation.clippingProven,false);assert.equal(r.saturation.recoveryVerified,false);
 assert.deepEqual(r.samples,samples);
});
test('restoration refuses invalid sample, calibration and settings without invoking getters',()=>{
 for(const p of [{scope:'real-mod'},{strength:NaN},{strength:3},{noiseProfileFrames:999},{noiseProfileFrames:8192},{clickThreshold:0},{rate:Infinity},{declick:'yes'}])assert.throws(()=>run(f.noisy,p),/FIXTURE_RESTORATION_REFUSED/);
 const bad=[...f.noisy];let called=false;Object.defineProperty(bad,'0',{get(){called=true;return 1;}});
 assert.throws(()=>run(bad),/FIXTURE_RESTORATION_REFUSED/);assert.equal(called,false);
 assert.throws(()=>run(Array(32769).fill(0)),/FIXTURE_RESTORATION_REFUSED/);
});

test('conservative impulse detector leaves inconsistent neighbors untouched',()=>{
 const samples=Array(2048).fill(0);samples[1299]=-4500;samples[1300]=18000;samples[1301]=4500;
 const r=run(samples,{strength:0});assert.equal(r.clicks.length,0);assert.deepEqual(r.samples,samples);
});
