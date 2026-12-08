import test from 'node:test';
import assert from 'node:assert/strict';
import {mixFixtureTracks} from '../../src/sound-mix-core.mjs';
const track=(id,patch={})=>({id,samples:[1000,2000,-3000,4000],offset:0,gainDb:0,pan:-1,mute:false,solo:false,fadeIn:0,fadeOut:0,...patch});
const run=(tracks,patch={})=>mixFixtureTracks({scope:'synthetic-fixture',rate:8192,frames:8,tracks,masterDb:0,ceilingDb:0,...patch});
test('multitrack positions mono sources precisely in stereo with hard pan',()=>{
 const a=track('a'),b=track('b',{offset:2,pan:1});
 const r=run([a,b]);assert.deepEqual(r.samples,[1000,0,2000,0,-3000,1000,4000,2000,0,-3000,0,4000,0,0,0,0]);
 assert.deepEqual(a.samples,[1000,2000,-3000,4000]);assert.equal(r.operationsEnabled,false);
});
test('mute wins over solo and solo excludes other tracks',()=>{
 const a=track('a'),b=track('b',{solo:true,pan:1});
 assert.deepEqual(run([a,b]).tracks.map(t=>t.active),[false,true]);
 const r=run([a,{...b,mute:true}]);assert.ok(r.samples.every(x=>x===0));assert.equal(r.outputMetrics.peakDbfs,null);
});
test('center pan uses equal power and fades modify only clip boundaries',()=>{
 const a=track('a',{samples:[10000,10000,10000,10000],pan:0,fadeIn:2,fadeOut:2});
 assert.deepEqual(run([a]).samples.slice(0,8),[0,0,3536,3536,3536,3536,0,0]);
});
test('master ceiling prevents integer clipping after summing multiple tracks',()=>{
 const a=track('a',{samples:[32767,32767]}),b=track('b',{samples:[32767,32767]});
 const r=run([a,b],{masterDb:12,ceilingDb:-1});
 assert.ok(r.preMetrics.peak>1);assert.ok(r.peakProtectionGain<1);assert.equal(r.samples[0],r.ceilingSample);assert.equal(r.truePeakVerified,false);
});
test('mixer rejects overlapping fade bounds, duplicate IDs, malformed sample and scope',()=>{
 for(const tracks of [[track('a'),track('a')],[track('a',{offset:7})],[track('a',{fadeIn:3,fadeOut:3})],[track('a',{pan:2})],[track('a',{samples:[NaN]})],Array(9).fill(track('a'))])
  assert.throws(()=>run(tracks),/FIXTURE_MIX_REFUSED/);
 assert.throws(()=>run([track('a')],{scope:'real-mod'}),/FIXTURE_MIX_REFUSED/);
});
