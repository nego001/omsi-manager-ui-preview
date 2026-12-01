import test from 'node:test';import assert from 'node:assert/strict';
import {processLocalAudioBatch as batch,MAX_BATCH_BYTES} from '../../src/local-audio-batch.mjs';
import {renderLocalWavRack,renderLocalWavRackAsync} from '../../src/local-wav-rack.mjs';
function wav(n=4096){const b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(96000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(i%2?4000:-4000,44+i*2);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
const settings={mode:'rms',targetDb:-18,ceilingDb:-1,maxBoostDb:6};
const file=(name,b,read=async()=>b)=>({name,size:b.byteLength,read});
test('R05.4E.6 sequential batch isolates invalid files and duplicate names with independent derivatives',async()=>{
 const b=wav(),before=b.slice(0),calls=[],f=(name,bytes)=>file(name,bytes,async()=>{calls.push(name);return bytes;});
 const r=await batch([f('engine.wav',b),f('broken.wav',new ArrayBuffer(3)),f('engine.wav',b)],settings);
 assert.deepEqual(calls,['engine.wav','broken.wav','engine.wav']);assert.deepEqual(r.rows.map(x=>x.status),['processed','invalid-wav','processed']);assert.notEqual(r.rows[0].outputName,r.rows[2].outputName);assert.equal(r.rows[0].targetReached,true);assert.equal(r.retainedBytes,2*b.byteLength);assert.deepEqual(new Uint8Array(b),new Uint8Array(before));
});
test('R05.4E.6 async rack is byte-identical to synchronous rack and cancellation rejects',async()=>{
 const b=wav(131072),chain=[{type:'gain',db:3},{type:'highpass',hz:80,q:.707}],a=renderLocalWavRack(b,chain),q=await renderLocalWavRackAsync(b,chain);
 assert.deepEqual(new Uint8Array(a.bytes),new Uint8Array(q.bytes));let checks=0;await assert.rejects(renderLocalWavRackAsync(b,chain,-1,4096,()=>++checks<20));
 const r=await batch([file('motor.wav',b)],{mode:'rack',gainDb:3,highpass:80,ceilingDb:-1});assert.deepEqual(new Uint8Array(r.rows[0].bytes),new Uint8Array(a.bytes));
});
test('R05.4E.6 preflight refuses excessive bytes and cancellation prevents further reads',async()=>{
 const b=wav(),f=file('a.wav',b);let reads=0;await assert.rejects(batch(Array.from({length:3},()=>({...f,size:MAX_BATCH_BYTES/2,read:async()=>{reads++;return b;}})),settings));assert.equal(reads,0);
 let live=true;await assert.rejects(batch([f,{...f,read:async()=>{reads++;return b;}}],settings,()=>live,(done)=>{if(done===1)live=false;}));assert.equal(reads,0);
});
