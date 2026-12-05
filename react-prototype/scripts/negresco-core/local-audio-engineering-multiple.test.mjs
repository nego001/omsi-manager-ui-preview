import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAudioEngineeringSession,engineeringAlternatives} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {renderLocalWavRack} from '../../src/local-wav-rack.mjs';
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
function wav(){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(30000*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
test('AI07.04D variants remain distinct and bounded at parameter edges',()=>{
 for(const [goal,rate,p,key] of [['peak-headroom',48000,{targetDb:-12},'targetDb'],['peak-headroom',48000,{targetDb:-1},'targetDb'],['low-cut',8000,{hz:20,q:1},'hz'],['low-cut',8000,{hz:3600,q:1},'hz'],['parametric-eq',48000,{hz:1000,q:1,db:12},'db']]){
  const rows=engineeringAlternatives(goal,rate,p);assert.equal(rows.length,3);assert.equal(new Set(rows.map(x=>x[key])).size,3);assert.ok(rows.some(x=>x[key]===p[key]));assert.ok(Object.isFrozen(rows)&&rows.every(Object.isFrozen));
 }
 assert.throws(()=>engineeringAlternatives('low-cut',8000,{hz:4000,q:1}),/REFUSED/);
});
test('AI07.04D three real candidates share exact source and reproduce independently',async()=>{
 const input=wav(),original=hash(input),s=createAudioEngineeringSession(input),rows=await s.prepareMany('low-cut',{parameters:{hz:80,q:.707}});
 assert.equal(rows.length,3);assert.equal(new Set(rows.map(r=>r.id)).size,3);assert.equal(new Set(rows.map(r=>r.outputSha256)).size,3);
 for(const r of rows){assert.equal(r.inputSha256,original);assert.deepEqual(r.before,rows[0].before);assert.equal(r.outputSha256,hash(renderLocalWavRack(input,r.chain,r.ceilingDb).bytes));}
 const a=await s.preview(rows[0].id,'candidate'),b=await s.preview(rows[2].id,'candidate');assert.notDeepEqual(a.channels[0],b.channels[0]);assert.equal(a.frames,b.frames);
 const out=await s.approve(rows[1].id);assert.equal(hash(out.bytes),rows[1].outputSha256);assert.equal(hash(input),original);for(const r of rows)await assert.rejects(s.approve(r.id));
});
test('AI07.04D cancellation, supersession and changed source invalidate every candidate',async()=>{
 const input=wav(),s=createAudioEngineeringSession(input),old=await s.prepareMany('peak-headroom');
 const a=s.prepareMany('low-cut'),b=s.prepare('parametric-eq');await assert.rejects(a,/CANCELLED/);const single=await b;await assert.rejects(s.preview(old[0].id,'candidate'));assert.equal(hash((await s.approve(single.id)).bytes),single.outputSha256);
 const rows=await s.prepareMany('low-cut');s.cancel();for(const r of rows)await assert.rejects(s.preview(r.id,'candidate'));
 const next=await s.prepareMany('peak-headroom');new DataView(input).setInt16(44,123,true);await assert.rejects(s.approve(next[0].id));await assert.rejects(s.approve(next[1].id));
});
test('AI07.04D identical outputs allowed without inventing quality ranking',async()=>{
 const p=new Uint8Array(192000),s=createAudioEngineeringSession(pcmToCaptureWav(p,1)),rows=await s.prepareMany('peak-headroom');
 assert.equal(new Set(rows.map(x=>x.outputSha256)).size,1);assert.ok(rows.every(r=>r.delta.perceptualImprovementVerified===false&&r.delta.rmsDb===null));
 const c=await s.approve(rows[2].id);assert.equal(hash(c.bytes),rows[2].outputSha256);
});
