import test from 'node:test';
import assert from 'node:assert/strict';
import {processFixtureDsp} from '../negresco-reader/fixture-dsp.mjs';
import {makeDspFixture,buildFixtureDspPreview} from '../fixture-dsp-preview.mjs';
const run=(bytes,chain,ceilingDb=0)=>processFixtureDsp({scope:'synthetic-fixture',path:'Sound/fixture.wav',bytes,chain,ceilingDb});
test('DSP biquads attenuate out-of-band tones and preserve isolated silent channel',()=>{
 const rate=44100;
 for(const [type,hz] of [['lowpass',6000],['highpass',100]]){
  const b=makeDspFixture({left:i=>Math.round(10000*Math.sin(2*Math.PI*hz*i/rate)),right:()=>0});
  const r=run(b,[{type,hz:800,q:.707}]);
  assert.ok(r.outputMetrics.rms<r.originalMetrics.rms*.1);
  for(let i=46;i<r.bytes.length;i+=4)assert.equal(r.bytes.readInt16LE(i),0);
 }
});
test('DSP peaking boost and linked compressor have measurable effects without altering source',()=>{
 const b=makeDspFixture({left:i=>Math.round(10000*Math.sin(2*Math.PI*1000*i/44100)),right:i=>Math.round(5000*Math.sin(2*Math.PI*1000*i/44100))}),before=Buffer.from(b);
 const eq=run(b,[{type:'peaking',hz:1000,q:1,db:6}]);assert.ok(eq.outputMetrics.rms>eq.originalMetrics.rms*1.8);
 const c=run(b,[{type:'compressor',thresholdDb:-24,ratio:4,attackMs:1,releaseMs:50}]);
 assert.ok(c.outputMetrics.rms<c.originalMetrics.rms*.6);assert.ok(c.stages[0].minimumCompressorGain<.5);
 assert.deepEqual(b,before);assert.deepEqual(c.bytes.subarray(0,44),before.subarray(0,44));
});
test('DSP chain order matters and global ceiling prevents integer clipping',()=>{
 const b=makeDspFixture(),gain={type:'gain',db:18},comp={type:'compressor',thresholdDb:-20,ratio:4,attackMs:1,releaseMs:50};
 const a=run(b,[gain,comp],-1),c=run(b,[comp,gain],-1);
 assert.notEqual(a.derivedDigest,c.derivedDigest);assert.ok(a.outputMetrics.peak<=a.ceilingSample/32768);
 assert.equal(a.truePeakVerified,false);assert.equal(a.clippingPerformed,false);assert.equal(a.operationsEnabled,false);
});
test('DSP refuses invalid parameters and unbounded or nonfixture chains',()=>{
 const b=makeDspFixture();
 for(const chain of [[{type:'gain',db:Infinity}],[{type:'lowpass',hz:30000,q:1}],[{type:'compressor',thresholdDb:-20,ratio:0,attackMs:1,releaseMs:20}],Array(9).fill({type:'gain',db:1}),[{type:'plugin',path:'x'}],Array(1)])
  assert.throws(()=>run(b,chain),/FIXTURE_DSP_REFUSED/);
 assert.throws(()=>processFixtureDsp({scope:'real-mod',path:'a.wav',bytes:b,chain:[],ceilingDb:0}),/FIXTURE_DSP_REFUSED/);
 const p=buildFixtureDspPreview();assert.equal(p.modes.length,4);assert.ok(p.modes.every(x=>!Object.hasOwn(x,'bytes')&&x.operationsEnabled===false));assert.deepEqual(buildFixtureDspPreview(),p);
});
