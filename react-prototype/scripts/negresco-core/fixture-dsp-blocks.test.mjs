import test from 'node:test';
import assert from 'node:assert/strict';
import {processDspSamples,processDspBlocks} from '../../src/sound-dsp-core.mjs';
const chain=[{type:'gain',db:6},{type:'highpass',hz:90,q:.707},{type:'peaking',hz:800,q:1,db:4},{type:'lowpass',hz:3500,q:.8},{type:'compressor',thresholdDb:-18,ratio:4,attackMs:5,releaseMs:80}];
const input=(ch=2,frames=1027)=>({rate:48000,channels:ch,chain,ceilingDb:-1,samples:Array.from({length:frames*ch},(_,i)=>Math.round(24000*Math.sin(i*.17)*(i<frames*ch/2?1:.15))||0)});
test('SS09.3 block processing exactly matches original samples and metrics across arbitrary frame boundaries',()=>{
 for(const ch of [1,2]){
  const x=input(ch),expected=processDspSamples(x);
  for(const blockFrames of [1,7,64,127,256,1024,1027,32768])assert.deepEqual(processDspBlocks({...x,blockFrames}),expected);
 }
});
test('SS09.3 filter impulse crosses a block boundary without resetting channel states',()=>{
 const x={...input(2,64),chain:[{type:'lowpass',hz:900,q:.707}],samples:Array(128).fill(0)};
 x.samples[14]=25000;
 const r=processDspBlocks({...x,blockFrames:8});
 assert.deepEqual(r,processDspSamples(x));
 assert.ok(r.outputSamples.slice(16).some((v,i)=>i%2===0&&v!==0));
 assert.ok(r.outputSamples.every((v,i)=>i%2===0||v===0));
});
test('SS09.3 linked compressor retains gain history through loud and quiet segments',()=>{
 const x={...input(2,1024),chain:[{type:'compressor',thresholdDb:-24,ratio:8,attackMs:1,releaseMs:120}],samples:Array.from({length:2048},(_,i)=>i<1024?(i%2?1000:28000):1000)};
 const r=processDspBlocks({...x,blockFrames:64});
 assert.deepEqual(r,processDspSamples(x));assert.ok(r.stages[0].minimumCompressorGain<.5);
 assert.ok(Math.abs(r.outputSamples[1024])<Math.abs(r.outputSamples.at(-2)));
});
test('SS09.3 one global ceiling preserves quiet block relative level and exact bypass',()=>{
 const x={...input(1,8),samples:[100,200,300,400,30000,32000,30000,20000],chain:[{type:'gain',db:12}]};
 const r=processDspBlocks({...x,blockFrames:4});
 assert.deepEqual(r,processDspSamples(x));assert.ok(r.peakProtectionGain<1);assert.ok(r.outputSamples[0]<500);
 assert.deepEqual(processDspBlocks({...x,chain:[],blockFrames:3}),processDspSamples({...x,chain:[]}));
});
test('SS09.3 invalid boundaries and sample getters fail closed, input remains immutable',()=>{
 const x=input(),before=structuredClone(x);const r=processDspBlocks({...x,blockFrames:13});
 assert.deepEqual(x,before);assert.equal(r.operationsEnabled,false);assert.ok(Object.isFrozen(r.outputSamples));
 for(const blockFrames of [0,-1,1.5,32769,NaN])assert.throws(()=>processDspBlocks({...x,blockFrames}),/FIXTURE_DSP_REFUSED/);
 let called=false;const samples=[1,2];Object.defineProperty(samples,'0',{get(){called=true;return 1;}});
 assert.throws(()=>processDspBlocks({...x,samples,blockFrames:1}),/FIXTURE_DSP_REFUSED/);assert.equal(called,false);
});
