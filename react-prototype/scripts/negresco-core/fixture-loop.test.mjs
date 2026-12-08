import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFixtureLoop} from '../../src/sound-loop-core.mjs';
const run=(samples,patch={})=>buildFixtureLoop({scope:'synthetic-fixture',samples,rate:8192,channels:1,start:0,end:samples.length,crossfadeFrames:0,speed:1,...patch});
test('loop identity preserves exact integer samples including negative rail',()=>{
 const a=Array.from({length:64},(_,i)=>i===0?-32768:i*30),r=run(a);
 assert.deepEqual(r.samples,a);assert.equal(r.loopFrames,64);assert.equal(r.outputFrames,64);assert.equal(r.peakProtectionGain,1);
 assert.equal(r.operationsEnabled,false);assert.ok(Object.isFrozen(r.samples));
});
test('crossfade uses explicit linear overlap and preserves independent stereo channels',()=>{
 const a=Array.from({length:64},(_,i)=>i*100),stereo=a.flatMap(v=>[v,-v]);
 const r=run(stereo,{channels:2,end:64,crossfadeFrames:8});
 assert.equal(r.loopFrames,56);assert.equal(r.samples.length,112);
 assert.deepEqual(r.samples.slice(0,2),[800,-800]);assert.deepEqual(r.samples.slice(-2),[700,-700]);
 assert.equal(r.originalSeamJump,6300);assert.equal(r.loopSeamJump,100);
 assert.equal(r.loopSamples[48*2],5600);
 assert.deepEqual(stereo,a.flatMap(v=>[v,-v]));
});
test('speed changes output length and preserves DC through periodic sinc resampling',()=>{
 const a=Array(1024).fill(12000);
 for(const speed of [.5,1,2]){const r=run(a,{speed});assert.equal(r.outputFrames,1024/speed);assert.ok(r.samples.every(v=>v===12000));}
 const r=run(a,{speed:1.3});assert.equal(r.outputFrames,788);assert.equal(r.actualSpeed,1024/788);
});
test('windowed sinc suppresses out-of-band tone at double speed and preserves in-band tone',()=>{
 const tone=hz=>Array.from({length:4096},(_,i)=>Math.round(10000*Math.sin(2*Math.PI*hz*i/8192))||0);
 const rms=a=>Math.sqrt(a.reduce((s,v)=>s+v*v,0)/a.length);
 const low=run(tone(256),{speed:2}),high=run(tone(3072),{speed:2});
 assert.ok(rms(low.samples)>6500);assert.ok(rms(high.samples)<150);
 assert.equal(high.aliasFreeVerified,false);
});
test('loop processing refuses invalid bounds, noninteger samples, scope and accessors',()=>{
 const a=Array(64).fill(0);
 for(const p of [{scope:'real-mod'},{speed:NaN},{speed:3},{crossfadeFrames:1},{crossfadeFrames:22},{start:40},{end:65},{channels:3},{samples:Array(64)},{samples:[NaN,...a]}])
 assert.throws(()=>run(a,p),/FIXTURE_LOOP_REFUSED/);
 const bad=[...a];let called=false;Object.defineProperty(bad,'0',{get(){called=true;return 0;}});
 assert.throws(()=>run(bad),/FIXTURE_LOOP_REFUSED/);assert.equal(called,false);
});
