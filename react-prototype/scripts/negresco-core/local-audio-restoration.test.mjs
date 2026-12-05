import test from 'node:test';import assert from 'node:assert/strict';
import {restoreLocalNoise as restore} from '../../src/local-audio-restoration.mjs';
function wav(ch=1,n=8192){const b=Buffer.alloc(44+n*ch*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(ch,22);b.writeUInt32LE(48000,24);b.writeUInt32LE(48000*ch*2,28);b.writeUInt16LE(ch*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*ch*2,40);for(let i=0;i<n;i++)for(let c=0;c<ch;c++){const noise=3000*Math.sin(2*Math.PI*i/16+c),tone=i<2048?0:10000*Math.sin(2*Math.PI*i/64+c);b.writeInt16LE(Math.round(noise+tone),44+(i*ch+c)*2);}return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}
function amplitude(b,period,c=0,ch=1){const d=new DataView(b),frames=(b.byteLength-44)/(2*ch);let re=0,im=0;for(let i=1024;i<frames-1024;i++){const x=d.getInt16(44+(i*ch+c)*2,true),a=2*Math.PI*i/period;re+=x*Math.cos(a);im+=x*Math.sin(a);}return 2*Math.hypot(re,im)/(frames-2048);}
test('R05.4E.1 selected spectral noise profile attenuates known interference while preserving separate tone',async()=>{
 const b=wav(2),before=b.slice(0),r=await restore(b,0,2048,2048,8192,1);
 assert.equal(r.info.frames,6144);assert.equal(r.info.channels,2);assert.equal(r.info.rate,48000);assert.equal(r.profileWindows,3);
 for(let c=0;c<2;c++){assert.ok(amplitude(r.bytes,16,c,2)<1000);assert.ok(amplitude(r.bytes,64,c,2)>9000);}
 assert.ok(r.outputRms<r.inputRms);assert.deepEqual(new Uint8Array(b),new Uint8Array(before));assert.equal(r.qualityVerified,false);
});
test('R05.4E.1 strength zero preserves exact selected PCM samples including rails',async()=>{
 const b=wav();new DataView(b).setInt16(44+2048*2,-32768,true);const r=await restore(b,0,2048,2048,8192,0);
 assert.deepEqual(new Uint8Array(r.bytes,44),new Uint8Array(b,44+2048*2));assert.equal(r.protection,1);assert.equal(r.inputRms,r.outputRms);
});
test('R05.4E.1 overlapping and short profiles, excessive strength and cancellation are refused',async()=>{
 const b=wav();for(const args of [[0,100,2048,8192,1],[0,3000,2048,8192,1],[0,2048,2048,8192,3]])await assert.rejects(restore(b,...args));
 let checks=0;await assert.rejects(restore(b,0,2048,2048,8192,1,()=>++checks<3));assert.equal(checks,3);
});
