import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {renderLocalWavRack} from '../../src/local-wav-rack.mjs';
const sha=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
function wav(amplitude=30000){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(amplitude*Math.sin(2*Math.PI*50*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
test('AI07.04A measured headroom proposal matches independent gain and exact derivative hash',async()=>{
 const input=wav(),original=sha(input),s=createAudioEngineeringSession(input),p=await s.prepare('peak-headroom');
 assert.equal(p.inputSha256,original);assert.equal(p.before.peak,30000/32768);assert.ok(Math.abs(p.chain[0].db-(-3-20*Math.log10(30000/32768)))<1e-12);assert.ok(p.after.peak<=10**(-3/20));assert.equal(p.after.railSamples,0);assert.equal(p.physicalListeningVerified,false);assert.equal(p.frames,48000);
 const out=await s.approve(p.id);assert.equal(sha(out.bytes),p.outputSha256);assert.deepEqual(new Uint8Array(out.bytes),new Uint8Array(renderLocalWavRack(input,p.chain,-3).bytes));assert.equal(sha(input),original);await assert.rejects(s.approve(p.id));
});
test('AI07.04A quiet input never amplified and highpass experiment changes actual PCM',async()=>{
 const input=wav(1000),s=createAudioEngineeringSession(input),a=await s.prepare('peak-headroom');assert.equal(a.chain[0].db,0);assert.equal(a.after.peak,a.before.peak);
 const b=await s.prepare('low-cut');assert.equal(b.chain[0].hz,80);assert.ok(b.after.rms<b.before.rms);const out=await s.approve(b.id);assert.equal(sha(out.bytes),b.outputSha256);
});
test('AI07.04A invalid goal, wrong approval, cancellation and changed input refuse',async()=>{
 const input=wav(),s=createAudioEngineeringSession(input);await assert.rejects(s.prepare('shell'));let p=await s.prepare('peak-headroom');await assert.rejects(s.approve('wrong'));await assert.rejects(s.approve(p.id));p=await s.prepare('low-cut');s.cancel();await assert.rejects(s.approve(p.id));p=await s.prepare('peak-headroom');new DataView(input).setInt16(44,123,true);await assert.rejects(s.approve(p.id));await assert.rejects(s.prepare('peak-headroom',{isCurrent:()=>false}));
});
test('AI07.04A superseded async processing cannot publish or approve stale output',async()=>{
 const s=createAudioEngineeringSession(wav());const a=s.prepare('low-cut');const b=s.prepare('peak-headroom');await assert.rejects(a,/CANCELLED/);const p=await b;const out=await s.approve(p.id);assert.equal(sha(out.bytes),p.outputSha256);
});
