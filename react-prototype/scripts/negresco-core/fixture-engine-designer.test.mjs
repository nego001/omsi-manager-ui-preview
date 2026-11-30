import test from 'node:test';
import assert from 'node:assert/strict';
import {engineLayerWeights,renderFixtureEngine} from '../../src/sound-engine-designer.mjs';
const run=(points,patch={})=>renderFixtureEngine({scope:'synthetic-fixture',rate:8192,frames:4096,points,masterDb:0,...patch});
const fixed=(rpm,load)=>[{frame:0,rpm,load},{frame:4095,rpm,load}];
test('engine layer transitions conserve squared engine weights across RPM anchors',()=>{
 for(const rpm of [600,900,1199,1200,1201,1800,2400]){
  const w=engineLayerWeights({rpm,load:1});assert.ok(Math.abs(w.idle**2+w.low**2+w.high**2-1)<1e-12);
 }
 assert.ok(engineLayerWeights({rpm:600,load:1}).idle===1);
 assert.ok(engineLayerWeights({rpm:2400,load:1}).high===1);
 assert.equal(engineLayerWeights({rpm:1800,load:0}).turbo,0);
});
test('engine render mixes five actual sample layers and load changes turbo signal',()=>{
 const a=run(fixed(1800,0)),b=run(fixed(1800,1));
 assert.equal(a.layers.length,5);assert.equal(a.samples.length,8192);
 assert.ok(a.layers.find(x=>x.id==='turbo').samples.every(v=>v===0));
 assert.ok(b.layers.find(x=>x.id==='turbo').samples.some(v=>v!==0));
 assert.notDeepEqual(a.samples,b.samples);assert.equal(b.operationsEnabled,false);
 assert.equal(b.recordedEngine,false);assert.equal(b.physicalModelVerified,false);
});
test('engine trajectory interpolates parameters and preserves deterministic oscillator state',()=>{
 const points=[{frame:0,rpm:600,load:0},{frame:2048,rpm:1200,load:.5},{frame:4095,rpm:2400,load:1}],before=structuredClone(points),r=run(points);
 assert.deepEqual(points,before);assert.deepEqual(run(points),r);
 assert.equal(r.trajectory[0].rpm,600);assert.equal(r.trajectory.at(-1).rpm,2400);
 assert.equal(r.trajectory.find(p=>p.frame===1024).rpm,900);
 assert.equal(r.trajectory.find(p=>p.frame===1024).load,.25);
 assert.ok(r.layers.every(l=>l.samples.length===4096));
 assert.equal(r.phaseIntegrated,true);
 // At the low layer anchor, the phase is integrated even while the layer was inaudible.
 let phase=0;for(let i=0;i<2048;i++)phase=(phase+2*Math.PI*((600+600*i/2048)/20)/8192)%(2*Math.PI);
 const expected=Math.round(6500*(.55+.45*.5)*(Math.sin(phase)+.5*Math.sin(3*phase)))||0;
 assert.equal(r.layers[1].samples[2048],expected);
});
test('engine master remains within sample peak ceiling and refuses malformed trajectories',()=>{
 const r=run(fixed(2400,1),{masterDb:12});assert.ok(r.outputMetrics.peak<=10**(-1/20));
 for(const points of [[{frame:0,rpm:599,load:0},{frame:4095,rpm:2400,load:1}],[{frame:0,rpm:600,load:0},{frame:0,rpm:600,load:0},{frame:4095,rpm:2400,load:1}],fixed(1200,NaN),Array(2)])assert.throws(()=>run(points),/FIXTURE_ENGINE_SOUND_REFUSED/);
 assert.throws(()=>run(fixed(1200,1),{scope:'real-mod'}),/FIXTURE_ENGINE_SOUND_REFUSED/);
});
