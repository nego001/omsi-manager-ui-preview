import test from 'node:test';
import assert from 'node:assert/strict';
import {renderLocalWavGain as render,localWavDerivativeName as name} from '../../src/local-wav-render.mjs';
import {inspectLocalPcmWav as inspect,readLocalPcmSegment as read} from '../../src/local-pcm-wav.mjs';
import {processDspBlocks} from '../../src/sound-dsp-core.mjs';
function wav(samples,channels=1,metadata=false){
 const offset=metadata?56:44,b=Buffer.alloc(offset+samples.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(48000*channels*2,28);b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34);
 if(metadata){b.write('JUNK',36);b.writeUInt32LE(4,40);b.fill(123,44,48);}
 b.write('data',offset-8);b.writeUInt32LE(samples.length*2,offset-4);samples.forEach((s,i)=>b.writeInt16LE(s,offset+i*2));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
test('R02 full-file gain matches existing DSP for stereo PCM and preserves selected source',()=>{
 const input=wav([1000,-2000,30000,-32768,0,20],2,true),before=input.slice(0),r=render(input,6),s=read(input,0,3);
 const expected=processDspBlocks({...s,chain:[{type:'gain',db:6}],ceilingDb:-1,blockFrames:2});
 assert.deepEqual(read(r.bytes,0,3).samples,expected.outputSamples);assert.deepEqual(input,before);
 assert.equal(r.frames,3);assert.equal(r.channels,2);assert.equal(r.rate,48000);assert.equal(r.metadataPreserved,false);assert.equal(r.bytes.byteLength,56);
});
test('R02 full WAV exceeds preview limit and uses one global ceiling',()=>{
 const samples=Array.from({length:100001},(_,i)=>i===100000?32000:1000),input=wav(samples),r=render(input,12);
 assert.equal(inspect(r.bytes).frames,samples.length);
 assert.equal(read(r.bytes,0,1).samples[0],read(r.bytes,50000,1).samples[0]);
 assert.ok(read(r.bytes,100000,1).samples[0]<=Math.floor(32767*10**(-1/20)));
 assert.ok(r.peakProtectionGain<1);assert.equal(r.sourceModified,false);
});
test('R02 validates gain and generates safe derivative filename without path separators',()=>{
 const b=wav([0,100,-100]);for(const g of [NaN,Infinity,13,-25,'6'])assert.throws(()=>render(b,g),/LOCAL_WAV_RENDER_REFUSED/);
 assert.throws(()=>render(b,0,1),/LOCAL_WAV_RENDER_REFUSED/);
 assert.equal(name('motor.wav'),'negresco-motor-processado.wav');assert.match(name('../a:b.wav'),/^negresco-[A-Za-z0-9_-]+-processado\.wav$/);
 const r=render(b,0,0);assert.deepEqual(read(r.bytes,0,3).samples,[0,100,-100]);
});
