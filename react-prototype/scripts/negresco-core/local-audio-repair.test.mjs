import test from 'node:test';import assert from 'node:assert/strict';
import {repairLocalAudio as repair} from '../../src/local-audio-repair.mjs';
function wav(samples,ch=1){const b=Buffer.alloc(44+samples.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(ch,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(48000*ch*2,28);b.writeUInt16LE(ch*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples.length*2,40);samples.forEach((x,i)=>b.writeInt16LE(x,44+2*i));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const pcm=b=>Array.from(new Int16Array(b,44));
test('R05.4E.2 isolated impulse interpolation preserves unaffected samples and original',async()=>{
 const samples=[1000,1000,1000,24000,1000,1000,1000],b=wav(samples),before=b.slice(0),r=await repair(b,0,samples.length,{declip:false});
 assert.equal(r.channels[0].clicks,1);assert.deepEqual(pcm(r.bytes),Array(samples.length).fill(1000));assert.deepEqual(new Uint8Array(b),new Uint8Array(before));
});
test('R05.4E.2 short rail reconstruction estimates crest with bounded global protection',async()=>{
 const samples=[10000,30000,32767,32767,30000,10000],b=wav(samples),r=await repair(b,0,samples.length,{declick:false});
 assert.equal(r.channels[0].repairedRuns,1);assert.equal(r.channels[0].repairedRailSamples,2);assert.ok(r.protectionGain<1);assert.ok(pcm(r.bytes)[2]>pcm(r.bytes)[1]);assert.equal(r.qualityVerified,false);
});
test('R05.4E.2 ambiguous long plateau stays unaltered; exact bypass preserves negative rail',async()=>{
 const samples=[-32768,-32768,0,32767,32767,32767,32767,32767,0],b=wav(samples),r=await repair(b,0,samples.length,{declick:false,maxRailRun:2});
 assert.equal(r.channels[0].repairedRuns,0);assert.deepEqual(pcm(r.bytes),samples);
 const z=await repair(b,0,samples.length,{declick:false,declip:false});assert.deepEqual(pcm(z.bytes),samples);assert.equal(z.protectionGain,1);
});
test('R05.4E.2 stereo channel isolation and cancellation',async()=>{
 const samples=[0,300,0,300,0,300,22000,300,0,300,0,300,0,300],b=wav(samples,2),r=await repair(b,0,7,{declip:false});assert.equal(r.channels[0].clicks,1);assert.equal(r.channels[1].clicks,0);assert.deepEqual(pcm(r.bytes).filter((_,i)=>i%2),Array(7).fill(300));await assert.rejects(repair(b,0,7,{},()=>false));await assert.rejects(repair(b,0,7,{maxRailRun:99}));
});
