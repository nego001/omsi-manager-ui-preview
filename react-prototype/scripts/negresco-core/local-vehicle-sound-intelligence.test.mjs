import test from 'node:test';import assert from 'node:assert/strict';
import {inspectLocalOmsiCfg} from '../../src/local-omsi-cfg.mjs';
import {createVehicleSoundHints,describeVehicleSpectrum} from '../../src/local-vehicle-sound-intelligence.mjs';
import {analyzeLocalAudioQuality} from '../../src/local-audio-quality.mjs';
const cfg=s=>inspectLocalOmsiCfg(new TextEncoder().encode(s).buffer,'utf-8');
function wav(frames,hz){
 const b=new ArrayBuffer(44+frames*2),d=new DataView(b),str=(at,s)=>{for(const c of s)d.setUint8(at++,c.charCodeAt(0));};
 str(0,'RIFF');d.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,48000,true);d.setUint32(28,96000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,frames*2,true);
 for(let i=0;i<frames;i++)d.setInt16(44+2*i,Math.round(12000*Math.sin(2*Math.PI*hz*i/48000)),true);return b;
}
test('R05.4C role suggestions distinguish path, pitch and trigger evidence and retain ambiguity',()=>{
 const hints=createVehicleSoundHints(cfg('[loopsound]\nturbo_01.wav\n48000\nengineRPM\n1200\n1\n[trigger]\ncompressor_start\n'));
 const h=hints('turbo_01.wav');assert.deepEqual(h.suggestions,[{role:'engine',sources:['cfg-pitch-variable']},{role:'compressor',sources:['cfg-trigger-name']},{role:'turbo',sources:['file-path-name']}]);assert.deepEqual(h.pitchVariables,['engineRPM']);assert.deepEqual(h.triggers,['compressor_start']);assert.equal(h.acousticIdentityVerified,false);
 assert.deepEqual(hints('motorway.wav').suggestions,[]);assert.deepEqual(hints('ar condicionado.wav').suggestions,[{role:'climate',sources:['file-path-name']}]);
});
test('R05.4C sampled spectrum reports measured dominant bin not inferred motor speed',async()=>{
 const b=wav(8192,937.5),before=b.slice(0),r=describeVehicleSpectrum(b,await analyzeLocalAudioQuality(b));
 assert.equal(r.fftSize,2048);assert.equal(r.binSpacingHz,48000/2048);assert.equal(r.windows.length,3);assert.ok(r.windows.every(w=>w.dominantHz===937.5));assert.deepEqual(new Uint8Array(b),new Uint8Array(before));
 const z=wav(2048,0),s=describeVehicleSpectrum(z,await analyzeLocalAudioQuality(z));assert.equal(s.windows[0].dominantHz,null);
});
test('R05.4C malformed trigger is not used as category evidence',()=>{
 const hints=createVehicleSoundHints(cfg('[sound]\na.wav\n1\n[trigger]\nturbo\ncompressor\n'));assert.deepEqual(hints('a.wav').suggestions,[]);
});
