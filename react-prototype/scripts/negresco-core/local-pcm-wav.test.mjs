import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLocalPcmWav as inspect,readLocalPcmSegment as read} from '../../src/local-pcm-wav.mjs';
import {processDspBlocks} from '../../src/sound-dsp-core.mjs';
function wav(samples=[1000,-1000,2000,-2000],channels=2){
 const b=Buffer.alloc(44+samples.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(channels,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(48000*channels*2,28);b.writeUInt16LE(channels*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples.length*2,40);samples.forEach((v,i)=>b.writeInt16LE(v,44+i*2));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
test('local PCM decoder reads exact selected bytes and preserves stereo segment boundaries',()=>{
 const b=wav(),original=b.slice(0),m=inspect(b);
 assert.equal(m.frames,2);assert.equal(m.channels,2);assert.equal(m.rate,48000);
 assert.deepEqual(read(b,1,1).samples,[2000,-2000]);
 const r=processDspBlocks({...read(b,0,2),chain:[{type:'gain',db:6}],ceilingDb:-1,blockFrames:1});
 assert.ok(r.outputSamples[0]>1000);assert.deepEqual(b,original);
});
test('local PCM decoder rejects malformed headers, data lengths and invalid segment ranges',()=>{
 for(const offset of [0,4,8,16,20,22,28,32,34,36,40]){
  const b=wav();new DataView(b).setUint8(offset,255);assert.throws(()=>inspect(b),/LOCAL_PCM_WAV_REFUSED/);
 }
 for(const [start,count] of [[-1,1],[0,0],[0,3],[1,32769]])assert.throws(()=>read(wav(),start,count),/LOCAL_PCM_WAV_REFUSED/);
 assert.throws(()=>inspect(new ArrayBuffer(32*1024*1024+1)),/LOCAL_PCM_WAV_REFUSED/);
});
