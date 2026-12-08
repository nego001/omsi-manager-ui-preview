import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createAudioEngineeringSession,reviewEngineeringCandidates} from '../../src/local-audio-engineering.mjs';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {createWholeCopyHistory,appendWholeCopy,moveWholeCopy} from '../../src/local-whole-copy-history.mjs';
function wav(amplitude=30000){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(amplitude*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
const hash=b=>createHash('sha256').update(new Uint8Array(b)).digest('hex');
test('AI07.04E objective-specific recommendations use actual measurements and retain ties',async()=>{
 const s=createAudioEngineeringSession(wav()),rows=await s.prepareMany('peak-headroom',{parameters:{targetDb:-6}});
 const low=reviewEngineeringCandidates(rows,'min-peak'),rms=reviewEngineeringCandidates(rows,'preserve-rms');
 assert.deepEqual(low.preferredIds,[rows[0].id]);assert.deepEqual(rms.preferredIds,[rows[2].id]);assert.equal(low.perceptualQualityVerified,false);assert.equal(low.automaticSelection,false);assert.deepEqual(reviewEngineeringCandidates(rows).preferredIds,[]);
 const silent=await createAudioEngineeringSession(wav(0)).prepareMany('peak-headroom');const tie=reviewEngineeringCandidates(silent,'min-peak');assert.equal(tie.preferredIds.length,3);assert.equal(tie.identicalOutputs,true);
 assert.throws(()=>reviewEngineeringCandidates([rows[0],silent[0]],'min-peak'),/REFUSED/);
});
test('AI07.04E explicit human override records selection and reason without quality attestation',async()=>{
 const source=wav(),s=createAudioEngineeringSession(source),rows=await s.prepareMany('peak-headroom');
 const {render,decision}=await s.approveReviewed(rows[2].id,{criterion:'min-peak',reason:'listening-preference'});
 assert.equal(hash(render.bytes),decision.selected.outputSha256);assert.equal(decision.selected.id,rows[2].id);assert.equal(decision.review.rows.length,3);assert.equal(decision.physicalListeningVerified,false);assert.equal(decision.review.automaticSelection,false);assert.ok(Object.isFrozen(decision));assert.equal(decision.reason,'listening-preference');assert.equal(hash(source),decision.selected.inputSha256);
 await assert.rejects(s.approveReviewed(rows[0].id));
});
test('AI07.04E metric-priority must match a measured preference and stale approval fails closed',async()=>{
 const s=createAudioEngineeringSession(wav());let rows=await s.prepareMany('peak-headroom');
 await assert.rejects(s.approveReviewed(rows[2].id,{criterion:'min-peak',reason:'metric-priority'}),/REFUSED/);await assert.rejects(s.approve(rows[0].id));
 rows=await s.prepareMany('peak-headroom');const result=await s.approveReviewed(rows[0].id,{criterion:'min-peak',reason:'metric-priority'});assert.equal(result.decision.selected.id,rows[0].id);
 rows=await s.prepareMany('low-cut');s.cancel();await assert.rejects(s.approveReviewed(rows[0].id));
});
test('AI07.04E decision follows reversible copy state and is not retained after reset',async()=>{
 const s=createAudioEngineeringSession(wav()),plan=await s.prepare('low-cut'),{render,decision}=await s.approveReviewed(plan.id);
 let h=appendWholeCopy(createWholeCopyHistory(),render,'low-cut',decision);assert.equal(h.entries[h.index].decision,decision);h=moveWholeCopy(h,-1);assert.equal(h.entries[h.index].decision,null);h=moveWholeCopy(h,1);assert.equal(h.entries[h.index].decision,decision);h=createWholeCopyHistory(render);assert.equal(h.entries[0].decision,null);
});
