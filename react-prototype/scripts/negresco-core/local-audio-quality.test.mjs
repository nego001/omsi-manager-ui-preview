import test from 'node:test';import assert from 'node:assert/strict';
import {analyzeLocalAudioQuality as analyze} from '../../src/local-audio-quality.mjs';
function wav(samples,ch=1){
 const b=new ArrayBuffer(44+samples.length*2),d=new DataView(b),str=(at,s)=>{for(const c of s)d.setUint8(at++,c.charCodeAt(0));};
 str(0,'RIFF');d.setUint32(4,b.byteLength-8,true);str(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,ch,true);d.setUint32(24,48000,true);d.setUint32(28,48000*ch*2,true);d.setUint16(32,ch*2,true);d.setUint16(34,16,true);str(36,'data');d.setUint32(40,samples.length*2,true);for(let i=0;i<samples.length;i++)d.setInt16(44+i*2,samples[i],true);return b;
}
test('R05.4B exact peak RMS digital rails and silent stereo channel',async()=>{
 const b=wav([32767,0,-32768,0,0,0],2),before=b.slice(0),r=await analyze(b);
 assert.equal(r.channels[0].peak,1);assert.equal(r.channels[0].railSamples,2);assert.equal(r.channels[1].silent,true);assert.equal(r.channels[1].rmsDbfs,null);assert.ok(Math.abs(r.channels[0].rms-Math.sqrt(((32767/32768)**2+1)/3))<1e-12);
 assert.deepEqual(r.warnings,['full-scale-samples','silent-channel']);assert.deepEqual(new Uint8Array(b),new Uint8Array(before));
});
test('R05.4B distinguishes quiet, DC and abrupt wrap without declaring audible clipping',async()=>{
 const quiet=await analyze(wav([-10,10]));assert.deepEqual(quiet.warnings,['very-low-level']);
 const dc=await analyze(wav([2000,2000]));assert.deepEqual(dc.warnings,['dc-offset']);assert.equal(dc.loopSeamSuspect,false);
 const ramp=await analyze(wav(Array.from({length:101},(_,i)=>(i-50)*200)));assert.equal(ramp.loopSeamSuspect,true);
 const smooth=await analyze(wav([0,1000,0,-1000,0]));assert.equal(smooth.loopSeamSuspect,false);
});
test('R05.4B bounded blocks permit cancellation and preserve source',async()=>{
 const b=wav(new Int16Array(262145));let checks=0;
 await assert.rejects(analyze(b,()=>++checks<3),/LOCAL_AUDIO_QUALITY_REFUSED/);assert.equal(checks,3);
});
