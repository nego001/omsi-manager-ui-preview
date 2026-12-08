import test from 'node:test';
import assert from 'node:assert/strict';
import {transformFixturePcm16} from '../negresco-reader/fixture-pcm16-transform.mjs';
import {createFixedSoundWav,buildFixtureSoundPreview} from '../fixture-sound-preview.mjs';
const run=(bytes,mode='gain-half')=>transformFixturePcm16({scope:'synthetic-fixture',path:'Sound/fixture.wav',bytes,mode});
test('PCM16 gain and normalization preserve stereo structure and prevent saturation',()=>{
 const bytes=createFixedSoundWav(),original=Buffer.from(bytes);
 const half=run(bytes),double=run(bytes,'gain-double'),norm=run(bytes,'normalize');
 assert.equal(half.originalMetrics.peak,24000);assert.equal(half.derivedMetrics.peak,12000);
 assert.equal(double.derivedMetrics.peak,32767);assert.equal(double.gainLimited,true);
 assert.equal(norm.derivedMetrics.peak,29490);assert.equal(norm.gainLimited,false);
 for(const r of [half,double,norm]){
  assert.equal(r.channels,2);assert.equal(r.sampleRate,44100);assert.equal(r.frames,16);
  assert.equal(r.clippingPerformed,false);assert.equal(r.originalPreserved,true);assert.equal(r.operationsEnabled,false);
  assert.deepEqual(r.bytes.subarray(0,44),original.subarray(0,44));assert.notEqual(r.derivedDigest,r.originalDigest);
 }
 assert.deepEqual(bytes,original);
 assert.deepEqual(half.derivedSamples,half.originalSamples.map(x=>x/2));
});
test('PCM16 silence and negative full-scale are handled without wraparound',()=>{
 const silence=createFixedSoundWav();silence.fill(0,44);
 const s=run(silence,'normalize');assert.equal(s.derivedMetrics.peak,0);assert.equal(s.effectiveGain,1);
 const b=createFixedSoundWav();b.writeInt16LE(-32768,44);
 const r=run(b,'gain-double');assert.equal(r.derivedSamples[0],-32767);assert.equal(r.gainLimited,true);
});
test('PCM16 rejects unsupported bit depth, malformed structure, mode, scope and getter',()=>{
 const bytes=createFixedSoundWav(),q={scope:'synthetic-fixture',path:'Sound/fixture.wav',bytes,mode:'normalize'};
 const bad=Buffer.from(bytes);bad.writeUInt16LE(8,34);
 for(const patch of [{scope:'real-mod'},{path:'a.ogg'},{bytes:bad},{bytes:bytes.subarray(0,-1)},{mode:'unknown'},{bytes:Buffer.alloc(32769)},{operationsEnabled:true}])
  assert.throws(()=>transformFixturePcm16({...q,...patch}),/FIXTURE_PCM16_TRANSFORM_REFUSED/);
 let called=false;Object.defineProperty(q,'bytes',{get(){called=true;return bytes;}});assert.throws(()=>transformFixturePcm16(q),/FIXTURE_PCM16_TRANSFORM_REFUSED/);assert.equal(called,false);
});
test('sound projection is deterministic and excludes binary output',()=>{
 const r=buildFixtureSoundPreview();assert.deepEqual(buildFixtureSoundPreview(),r);
 assert.equal(r.modes.length,3);assert.ok(r.modes.every(x=>!Object.hasOwn(x,'bytes')&&x.originalDigest===r.originalDigest&&x.operationsEnabled===false));
 assert.equal(new Set(r.modes.map(x=>x.derivedDigest)).size,3);
});
