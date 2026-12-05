import test from 'node:test';import assert from 'node:assert/strict';
import {resolveLocalOmsiDependencies as resolve} from '../../src/local-omsi-dependencies.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
function wav(){const b=Buffer.alloc(46);b.write('RIFF');b.writeUInt32LE(38,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(2,40);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const file=(path,b,reads)=>({path:'sound/'+path,size:b.byteLength,read:async()=>{reads.push(path);return b.slice(0);}});
test('R04.2 exact selected folder matches repeated WAV once and diagnoses missing case invalid and unsafe',async()=>{
 const cfg=bytes('[sound]\nmotor\\low.wav\n1\n[loopsound]\nmotor\\low.wav\n44100\nrpm\n1200\n1\n[sound]\nTurbo.wav\n1\n[sound]\nmissing.wav\n1\n[sound]\nbad.wav\n1\n[sound]\n..\\outside.wav\n1\n'),reads=[];
 const r=await resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads),file('motor/low.wav',wav(),reads),file('turbo.wav',wav(),reads),file('bad.wav',bytes('bad'),reads),file('unused.wav',wav(),reads)]);
 assert.deepEqual(r.rows.map(x=>x.status),['matched-pcm16','matched-pcm16','case-mismatch','missing','invalid-or-unsupported-wav','unsafe-or-invalid']);assert.equal(r.rows[1].declaredRateDiffers,true);assert.deepEqual(reads,['sound.cfg','motor/low.wav','bad.wav']);assert.equal(r.cfgIdentityVerified,true);assert.equal(r.allReferencesMatched,false);assert.deepEqual(r.unmatchedWavs,['turbo.wav','unused.wav']);
});
test('R04.2 folder identity and ambiguous paths fail closed without reading candidate audio',async()=>{
 const cfg=bytes('[sound]\nA.wav\n1\n'),reads=[],other=bytes('[sound]\nB.wav\n1\n');
 await assert.rejects(resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',other,reads),file('A.wav',wav(),reads)]));assert.deepEqual(reads,['sound.cfg']);
 reads.length=0;const r=await resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads),file('A.wav',wav(),reads),file('a.wav',wav(),reads)]);assert.equal(r.rows[0].status,'ambiguous-case');assert.deepEqual(reads,['sound.cfg']);
 await assert.rejects(resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads),file('../A.wav',wav(),reads)]));await assert.rejects(resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads),file('sound.cfg',cfg,reads)]));
});
test('R04.2 read budget and cancellation never open disallowed files',async()=>{
 const cfg=bytes('[sound]\nA.wav\n1\n'),reads=[];
 const r=await resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads),{path:'sound/A.wav',size:32*1024*1024+1,read:async()=>{throw Error('must not read');}}]);assert.equal(r.rows[0].status,'budget-refused');assert.deepEqual(reads,['sound.cfg']);
 await assert.rejects(resolve('sound.cfg',cfg,'utf-8',[file('sound.cfg',cfg,reads)],()=>false));assert.deepEqual(reads,['sound.cfg']);
});
