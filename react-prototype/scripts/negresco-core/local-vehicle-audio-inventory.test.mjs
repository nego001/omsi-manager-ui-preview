import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inventoryLocalVehicleAudio as inventory} from '../../src/local-vehicle-audio-inventory.mjs';
const bytes=s=>new TextEncoder().encode(s).buffer;
function wav(){const b=new ArrayBuffer(46),d=new DataView(b);const str=(i,s)=>{for(const c of s)d.setUint8(i++,c.charCodeAt(0));};str(0,'RIFF');d.setUint32(4,38,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,48000,true);d.setUint32(28,96000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,2,true);return b;}
function fixture(){const cfg=bytes('[sound]\nengine.wav\n1\n[sound]\nengine.wav\n0.5\n[sound]\nUP.wav\n1\n'),audio=wav(),reads=[];const f=(path,b,size=b.byteLength)=>({path:'vehicle/'+path,size,read:async()=>{reads.push(path);return b;}});return {cfg,audio,reads,f,files:[f('sound.cfg',cfg),f('engine.wav',audio),f('up.wav',audio),f('spare.wav',audio),f('broken.wav',bytes('bad')),f('scripts.osc',bytes('ignored'))]};}
test('R05.4A explicit inventory reads selected WAVs once, records hashes and reference relations',async()=>{
 const x=fixture(),r=await inventory('sound.cfg',x.cfg,'utf-8',x.files);assert.equal(r.wavCount,4);assert.equal(r.counts['verified-pcm16'],3);assert.deepEqual(x.reads,['sound.cfg','engine.wav','broken.wav','spare.wav','up.wav']);assert.deepEqual(r.rows[0].lines,[1,4]);assert.equal(r.rows[0].sha256,createHash('sha256').update(new Uint8Array(x.audio)).digest('hex'));assert.equal(r.rows.find(x=>x.path==='up.wav').reference,'case-only');assert.equal(r.rows.find(x=>x.path==='spare.wav').reference,'not-in-selected-cfg');assert.equal(r.sourceModified,false);
});
test('R05.4A ambiguity and oversized entries are never read, other formats excluded',async()=>{
 const x=fixture();x.files.push(x.f('ENGINE.wav',x.audio),x.f('huge.wav',x.audio,33554433));const r=await inventory('sound.cfg',x.cfg,'utf-8',x.files);assert.equal(r.counts['ambiguous-case'],2);assert.equal(r.counts['budget-refused'],1);assert.ok(!x.reads.includes('engine.wav')&&!x.reads.includes('ENGINE.wav')&&!x.reads.includes('huge.wav'));
});
test('R05.4A refuses changed CFG and cancels without reading additional WAVs',async()=>{
 const x=fixture();await assert.rejects(inventory('sound.cfg',bytes('x'.repeat(x.cfg.byteLength)),'utf-8',x.files));x.reads.length=0;let live=true;await assert.rejects(inventory('sound.cfg',x.cfg,'utf-8',x.files,()=>live,()=>{live=false;}));assert.deepEqual(x.reads,['sound.cfg','engine.wav']);
});

test('R05.4B quality and declared loop rate use the existing single read per WAV',async()=>{
 const x=fixture();x.cfg=bytes('[loopsound]\nengine.wav\n44100\nrpm\n1200\n1\n');
 x.files[0]=x.f('sound.cfg',x.cfg);const r=await inventory('sound.cfg',x.cfg,'utf-8',x.files);
 const row=r.rows.find(r=>r.path==='engine.wav');assert.equal(row.loopDeclared,true);assert.deepEqual(row.rateMismatchLines,[1]);assert.deepEqual(row.quality.warnings,['digital-silence']);assert.equal(x.reads.filter(p=>p==='engine.wav').length,1);
});

test('R05.4C inventory exposes name hints independently of audio identity and short-file spectrum',async()=>{
 const x=fixture(),r=await inventory('sound.cfg',x.cfg,'utf-8',x.files),row=r.rows.find(r=>r.path==='engine.wav');
 assert.deepEqual(row.soundHints.suggestions,[{role:'engine',sources:['file-path-name']}]);assert.equal(row.soundHints.acousticIdentityVerified,false);assert.equal(row.spectrum.status,'too-short');assert.equal(r.spectralFiles,0);assert.equal(x.reads.filter(p=>p==='engine.wav').length,1);
});
