import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAudioEngineeringSession} from '../../src/local-audio-engineering.mjs';
import {createWholeCopyHistory,appendWholeCopy,moveWholeCopy} from '../../src/local-whole-copy-history.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
function wav(seconds=1){const p=new Uint8Array(seconds*192000),d=new DataView(p.buffer);for(let i=0;i<seconds*48000;i++){const v=Math.round(30000*Math.sin(2*Math.PI*50*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,-v,true);}return pcmToCaptureWav(p,seconds);}
test('AI07.04B actual original and candidate audition shares alignment, bounded duration and monitor gain',async()=>{
 const input=wav(4),s=createAudioEngineeringSession(input),plan=await s.prepare('low-cut');
 const a=await s.preview(plan.id,'original'),b=await s.preview(plan.id,'candidate');assert.equal(a.frames,144000);assert.equal(b.frames,a.frames);assert.equal(a.rate,b.rate);assert.equal(a.monitorGain,.25);assert.equal(b.monitorGain,.25);assert.equal(a.channels.length,2);assert.equal(a.channels[0][240],30000/32768);assert.equal(a.channels[1][240],-30000/32768);assert.notDeepEqual(a.channels[0],b.channels[0]);
 const value=b.channels[0][240];b.channels[0][240]=0;const out=await s.approve(plan.id);assert.equal(new DataView(out.bytes).getInt16(44+240*4,true)/32768,value);assert.equal(hash(out.bytes),plan.outputSha256);assert.equal(hash(input),plan.inputSha256);
});
test('AI07.04B audition refuses stale, cancelled, changed or invalid plan without granting approval',async()=>{
 const input=wav(),s=createAudioEngineeringSession(input);let p=await s.prepare('low-cut');await assert.rejects(s.preview('wrong','original'));await assert.rejects(s.preview(p.id,'invalid'));await assert.rejects(s.preview(p.id,'original',{isCurrent:()=>false}));s.cancel();await assert.rejects(s.preview(p.id,'candidate'));
 p=await s.prepare('low-cut');new DataView(input).setInt16(44,123,true);await assert.rejects(s.preview(p.id,'original'));await assert.rejects(s.approve(p.id));
});
test('AI07.04B approval history restores exact copies, supports redo and replaces branch',async()=>{
 const s=createAudioEngineeringSession(wav());let p=await s.prepare('low-cut'),a=await s.approve(p.id);p=await s.prepare('peak-headroom');const b=await s.approve(p.id);
 let h=createWholeCopyHistory();h=appendWholeCopy(h,a,'low-cut');h=appendWholeCopy(h,b,'peak-headroom');assert.equal(h.entries[h.index].render,b);h=moveWholeCopy(h,-1);assert.equal(hash(h.entries[h.index].render.bytes),hash(a.bytes));h=moveWholeCopy(h,-1);assert.equal(h.entries[h.index].render,null);h=moveWholeCopy(h,1);assert.equal(h.entries[h.index].render,a);h=appendWholeCopy(h,a,'low-cut');assert.equal(moveWholeCopy(h,1),h);assert.equal(h.entries.length,3);
});
test('AI07.04B bounded history evicts oldest states, manual reset preserves no stale undo',()=>{
 const render={bytes:new ArrayBuffer(8*1024*1024),sourceModified:false};let h=createWholeCopyHistory();for(let i=0;i<6;i++)h=appendWholeCopy(h,render,'low-cut');assert.equal(h.entries.length,4);assert.equal(h.index,3);assert.equal(h.entries.reduce((n,e)=>n+e.render.bytes.byteLength,0),32*1024*1024);h=createWholeCopyHistory(null);assert.equal(moveWholeCopy(h,-1),h);assert.throws(()=>appendWholeCopy(h,{...render,sourceModified:true},'low-cut'));
});
