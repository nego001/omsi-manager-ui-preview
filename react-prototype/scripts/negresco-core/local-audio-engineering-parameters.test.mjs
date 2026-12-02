import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioEngineeringSession,engineeringSettings} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {renderLocalWavRack} from '../../src/local-wav-rack.mjs';
import {createWholeCopyHistory,appendWholeCopy} from '../../src/local-whole-copy-history.mjs';
function wav(amplitude=30000){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(amplitude*Math.sin(2*Math.PI*1000*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
test('AI07.04C parameter bounds refuse unknown fields, coercion, accessors and out-of-band frequency',()=>{
 assert.deepEqual(engineeringSettings('low-cut',48000),{hz:80,q:.707});
 for(const [goal,rate,p] of [['low-cut',8000,{hz:4000,q:1}],['low-cut',48000,{hz:'80',q:1}],['low-cut',48000,{hz:80,q:NaN}],['peak-headroom',48000,{targetDb:0}],['parametric-eq',48000,{hz:1000,q:1,db:13}],['peak-headroom',48000,{targetDb:-3,extra:true}],['low-cut',48000,{get hz(){throw Error('getter invoked');},q:1}]])assert.throws(()=>engineeringSettings(goal,rate,p),/REFUSED/);
});
test('AI07.04C custom headroom is measured and does not amplify quiet audio',async()=>{
 const s=createAudioEngineeringSession(wav()),p=await s.prepare('peak-headroom',{parameters:{targetDb:-9}});
 assert.equal(p.ceilingDb,-9);assert.ok(p.after.peak<=10**(-9/20));assert.ok(p.delta.peakDb<0);assert.equal(p.delta.perceptualImprovementVerified,false);
 const quiet=await createAudioEngineeringSession(wav(100)).prepare('peak-headroom',{parameters:{targetDb:-9}});assert.equal(quiet.chain[0].db,0);assert.equal(quiet.delta.peakDb,0);
});
test('AI07.04C EQ processes actual PCM and records immutable settings and exact measured deltas',async()=>{
 const input=wav(10000),s=createAudioEngineeringSession(input),parameters={hz:1000,q:1,db:-6};
 const pending=s.prepare('parametric-eq',{parameters});parameters.db=9;const p=await pending;
 assert.equal(p.settings.db,-6);assert.ok(Object.isFrozen(p.settings));assert.equal(p.chain[0].type,'peaking');assert.ok(p.delta.rmsDb< -5);assert.equal(p.delta.rmsDb,20*Math.log10(p.after.rms/p.before.rms));
 const out=await s.approve(p.id);assert.deepEqual(new Uint8Array(out.bytes),new Uint8Array(renderLocalWavRack(input,p.chain,-1).bytes));assert.equal(appendWholeCopy(createWholeCopyHistory(),out,'parametric-eq').entries[1].goal,'parametric-eq');
});
test('AI07.04C silence has undefined dB deltas and a new invalid parameter request invalidates old approval',async()=>{
 const s=createAudioEngineeringSession(wav(0)),p=await s.prepare('low-cut',{parameters:{hz:160,q:1}});
 assert.equal(p.delta.peakDb,null);assert.equal(p.delta.rmsDb,null);assert.equal(p.after.railSamples,0);
 await assert.rejects(s.prepare('low-cut',{parameters:{hz:1,q:1}}),/REFUSED/);await assert.rejects(s.approve(p.id));
});
