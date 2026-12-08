import test from 'node:test';
import assert from 'node:assert/strict';
import {renderFixtureVehicleEnvironment} from '../../src/sound-vehicle-environment.mjs';
const frames=8192,rate=8192,points=[{frame:0,rpm:1200,load:.5},{frame:frames-1,rpm:1600,load:.7}];
const events=[{type:'gear',frame:1024,intensity:1},{type:'air',frame:3072,intensity:1},{type:'door',frame:5632,intensity:.7}];
const run=(patch={})=>renderFixtureVehicleEnvironment({scope:'synthetic-fixture',rate,frames,points,events,perspective:'exterior',distance:1,bearing:0,...patch});
test('vehicle events are deterministic, bounded by schedule and fade to zero at both edges',()=>{
 const a=run();assert.deepEqual(run(),a);assert.equal(a.samples.length,frames*2);assert.equal(a.events.length,3);
 for(const e of a.events){const t=a.eventTracks.find(t=>t.id===e.type);assert.ok(e.peak>0);assert.equal(t.samples[e.frame],0);assert.equal(t.samples[e.frame+e.frames-1],0);assert.ok(t.samples.every((v,i)=>i>=e.frame&&i<e.frame+e.frames||v===0));}
 assert.notDeepEqual(a.samples,run({events:[]}).samples);
 assert.equal(a.operationsEnabled,false);assert.equal(a.recordedVehicle,false);
});
test('exterior distance attenuates mix and hard pan isolates channels',()=>{
 const near=run(),far=run({distance:10}),right=run({bearing:1});
 assert.ok(Math.abs(far.outputMetrics.rms/near.outputMetrics.rms-.1)<.001);
 assert.ok(right.samples.every((v,i)=>i%2===1||v===0));assert.equal(far.distanceGain,.1);
});
test('interior perspective applies cabin filter and ignores exterior distance and pan',()=>{
 const a=run({perspective:'interior'}),b=run({perspective:'interior',distance:50,bearing:1});
 assert.deepEqual(a,b);assert.equal(a.cabinFilterHz,700);assert.ok(a.outputMetrics.rms<run().outputMetrics.rms);
 assert.equal(a.physicalAcousticsVerified,false);
});
test('vehicle environment refuses invalid event timing, scope and listener parameters',()=>{
 for(const p of [{scope:'real-mod'},{distance:0},{bearing:2},{perspective:'unknown'},{events:[{type:'door',frame:8191,intensity:1}]},{events:[{type:'unknown',frame:0,intensity:1}]},{events:[...events].reverse()},{events:Array(2)}])assert.throws(()=>run(p),/FIXTURE_VEHICLE_ENVIRONMENT_REFUSED/);
});
