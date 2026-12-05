import test from 'node:test';
import assert from 'node:assert/strict';
import {transformFixtureBmp} from '../negresco-reader/fixture-bmp-transform.mjs';
import {createFixedTextureBmp,buildFixtureTexturePreview} from '../fixture-texture-preview.mjs';
const run=(bytes,mode='grayscale')=>transformFixtureBmp({scope:'synthetic-fixture',path:'Texture/fixture.bmp',bytes,mode});
test('BMP24 transformations preserve original bytes, orientation, padding and exact pixel semantics',()=>{
 for(const topDown of [false,true]){
  const bytes=createFixedTextureBmp(topDown);
  for(let y=0;y<4;y++)bytes.fill(0x7e,54+y*24+21,54+(y+1)*24);
  const initial=Buffer.from(bytes),g=run(bytes),f=run(bytes,'flip-horizontal');
  assert.deepEqual(bytes,initial);assert.notEqual(g.originalDigest,g.derivedDigest);
  assert.equal(g.originalPixels[1][0],'#d23728');assert.equal(g.derivedPixels[1][0],'#646464');
  assert.deepEqual(f.derivedPixels,f.originalPixels.map(row=>[...row].reverse()));
  for(const r of [g,f]){
   assert.ok(r.originalPreserved);assert.equal(r.operationsEnabled,false);assert.equal(r.realWritesPerformed,false);
   assert.deepEqual(r.bytes.subarray(0,54),initial.subarray(0,54));
   for(let y=0;y<4;y++)assert.deepEqual(r.bytes.subarray(54+y*24+21,54+(y+1)*24),initial.subarray(54+y*24+21,54+(y+1)*24));
  }
  assert.deepEqual(run(f.bytes,'flip-horizontal').bytes,initial);
 }
});
test('BMP24 transformation rejects invalid scope, format, mode, accessor and oversized input',()=>{
 const bytes=createFixedTextureBmp(),q={scope:'synthetic-fixture',path:'Texture/fixture.bmp',bytes,mode:'grayscale'};
 for(const patch of [{scope:'real-mod'},{path:'a.dds'},{mode:'arbitrary'},{bytes:Buffer.alloc(16385)},{bytes:bytes.subarray(0,-1)},{operationsEnabled:true}])
  assert.throws(()=>transformFixtureBmp({...q,...patch}),/FIXTURE_BMP_TRANSFORM_REFUSED/);
 let called=false;Object.defineProperty(q,'bytes',{get(){called=true;return bytes;}});assert.throws(()=>transformFixtureBmp(q),/FIXTURE_BMP_TRANSFORM_REFUSED/);assert.equal(called,false);
});
test('texture preview is deterministic and contains pixels but no binary output or real authority',()=>{
 const r=buildFixtureTexturePreview();assert.deepEqual(buildFixtureTexturePreview(),r);
 assert.equal(r.modes.length,2);assert.equal(r.width,7);assert.equal(r.height,4);
 assert.ok(r.modes.every(x=>!Object.hasOwn(x,'bytes')&&x.originalDigest===r.originalDigest&&x.operationsEnabled===false));
 assert.notEqual(r.modes[0].derivedDigest,r.modes[1].derivedDigest);
});
