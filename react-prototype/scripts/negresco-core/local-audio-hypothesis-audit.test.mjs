import test from 'node:test';import assert from 'node:assert/strict';
import {pcmToCaptureWav} from '../../src/local-monitor-capture.mjs';
import {runAudioHypothesis,parseAudioHypothesisReport,auditAudioHypothesis,promoteHypothesisEvidence} from '../../src/local-audio-hypothesis.mjs';
function wav(){const p=new Uint8Array(192000),d=new DataView(p.buffer);for(let i=0;i<48000;i++){const v=Math.round(30000*Math.sin(2*Math.PI*80*i/48000));d.setInt16(i*4,v,true);d.setInt16(i*4+2,v,true);}return pcmToCaptureWav(p,1);}
const req={goal:'peak-headroom',parameters:{targetDb:-6},criterion:'min-peak',maxRackVisits:24000000,maxElapsedMs:30000};
test('AI07.06D fresh adaptive audit reproduces path and results, permits explicit temporary evidence only',async()=>{
 const source=wav(),r=await runAudioHypothesis(source,req),raw=JSON.stringify(r),parsed=parseAudioHypothesisReport(raw,source);
 assert.equal(parsed.rounds.length,2);const audit=await auditAudioHypothesis(source,raw);assert.equal(audit.state,'reproduced');assert.equal(audit.matchedCount,5);assert.equal(audit.decisionPathMatches,true);assert.equal(audit.independentImplementationVerified,false);
 assert.throws(()=>promoteHypothesisEvidence(audit),/REFUSED/);const evidence=promoteHypothesisEvidence(audit,{approved:true});assert.equal(evidence.evidence.investigationSha256,r.investigationSha256);assert.equal(evidence.persistentMemoryWritten,false);assert.equal(evidence.approvalGranted,false);
});
test('AI07.06D plausible changed result hash diverges and cannot be promoted',async()=>{
 const source=wav(),r=JSON.parse(JSON.stringify(await runAudioHypothesis(source,req)));r.rounds[0].report.results[0].outputSha256='a'.repeat(64);r.results[0].outputSha256='a'.repeat(64);
 const audit=await auditAudioHypothesis(source,JSON.stringify(r));assert.equal(audit.state,'diverged');assert.equal(audit.matchedCount,4);assert.equal(audit.evidence,null);assert.throws(()=>promoteHypothesisEvidence(audit,{approved:true}),/REFUSED/);
});
test('AI07.06D false leaders, budget, sequence and foreign source refused',async()=>{
 const source=wav(),r=JSON.parse(JSON.stringify(await runAudioHypothesis(source,req)));for(const invalid of [{...r,leaders:[]},{...r,estimatedRackVisitsUsed:1},{...r,stopReason:'tie'},{...r,rounds:r.rounds.slice(0,1)},{...r,approvalGranted:true}])assert.throws(()=>parseAudioHypothesisReport(JSON.stringify(invalid),source),/REFUSED/);
 const other=source.slice(0);new DataView(other).setInt16(44,123,true);await assert.rejects(auditAudioHypothesis(other,JSON.stringify(r)),/REFUSED/);
 await assert.rejects(auditAudioHypothesis(source,JSON.stringify({...r,investigationSha256:'a'.repeat(64)})),/REFUSED/);
});
test('AI07.06D cancellation and insufficient refinement budget remain distinct',async()=>{
 const source=wav(),r=await runAudioHypothesis(source,{...req,maxRackVisits:576000}),raw=JSON.stringify(r);assert.equal(r.stopReason,'rack-budget');assert.equal((await auditAudioHypothesis(source,raw)).state,'reproduced');
 const c=new AbortController();c.abort();await assert.rejects(auditAudioHypothesis(source,raw,{signal:c.signal}),/CANCELLED/);
});
