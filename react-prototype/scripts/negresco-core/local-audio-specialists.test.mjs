import test from 'node:test';import assert from 'node:assert/strict';
import {AUDIO_SPECIALISTS,inspectSpecialistTeam,createSpecialistBriefSession} from '../../src/local-audio-specialists.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const ctx=(x={})=>({route:'home',guide:null,desktop:false,wavLoaded:false,comparison:null,...x});
const reply=(b,code='no-conclusion',evidenceIds=[])=>JSON.stringify({schemaVersion:1,requestId:b.requestId,specialistId:b.specialistId,task:b.task,code,evidenceIds});
test('AI07.07A nine immutable specialist contracts are advisory only and reject unknown routes',()=>{
 assert.equal(AUDIO_SPECIALISTS.length,9);assert.equal(new Set(AUDIO_SPECIALISTS.map(x=>x.id)).size,9);assert.equal(new Set(AUDIO_SPECIALISTS.map(x=>x.task)).size,9);
 assert.ok(Object.isFrozen(AUDIO_SPECIALISTS)&&AUDIO_SPECIALISTS.every(r=>Object.isFrozen(r)&&Object.isFrozen(r.evidenceIds)));
 const state=inspectSpecialistTeam(ctx({canExecute:true,modelConnected:true}));assert.ok(state.every(r=>r.canExecute===false&&r.modelConnected===false&&r.physicalQualified===false));assert.equal(state.find(r=>r.id==='dsp').readiness,'needs-wav');assert.equal(state.find(r=>r.id==='security').readiness,'guidance-ready');
 assert.throws(()=>inspectSpecialistTeam(ctx({route:'shell'})),/REFUSED/);
});
test('AI07.07A evidence is role scoped and off-route context cannot retain it',async()=>{
 const comparison=await buildLocalComparison(createComparisonFixture(2,1)),c=ctx({route:'comparison',comparison}),team=inspectSpecialistTeam(c);
 const acoustic=team.find(r=>r.id==='acoustics'),telemetry=team.find(r=>r.id==='telemetry');assert.equal(acoustic.readiness,'evidence-ready');assert.equal(acoustic.revisionId,comparison.revisionId);
 assert.deepEqual(acoustic.evidenceRefs.map(r=>r.id),['selected-inputs','wav-integrity','coverage']);assert.deepEqual(telemetry.evidenceRefs.map(r=>r.id),['selected-inputs','capture-declaration','coverage']);assert.equal(telemetry.evidenceRefs[1].kind,'declaration');
 assert.equal(inspectSpecialistTeam(ctx({comparison})).find(r=>r.id==='telemetry').readiness,'needs-comparison');
 const s=createSpecialistBriefSession(),b=s.prepare('telemetry',c,{approved:true});assert.ok(!JSON.stringify(b).includes(comparison.expectedBus));assert.ok(!Object.hasOwn(b.scope,'records'));
 const r=s.review(reply(b,'review-required',['coverage']),c);assert.equal(r.claimVerified,false);assert.equal(r.origin,'untrusted-specialist-suggestion');assert.equal(r.modelExecuted,false);assert.equal(r.automaticAction,false);
});
test('AI07.07A explicit brief consent, exact response contract and one-shot review',()=>{
 const s=createSpecialistBriefSession(),c=ctx();assert.throws(()=>s.prepare('security',c),/REFUSED/);assert.throws(()=>s.prepare('shell',c,{approved:true}),/REFUSED/);
 let b=s.prepare('security',c,{approved:true});assert.throws(()=>s.review(JSON.stringify({...JSON.parse(reply(b)),execute:'shell'}),c),/REFUSED/);assert.throws(()=>s.review(reply(b),c),/REFUSED/);
 b=s.prepare('dsp',c,{approved:true});assert.throws(()=>s.review(reply(b,'review-required'),c),/REFUSED/);
 b=s.prepare('security',c,{approved:true});assert.throws(()=>s.review(reply(b,'no-conclusion',['coverage']),c),/REFUSED/);
 b=s.prepare('security',c,{approved:true});assert.equal(s.review(reply(b,'review-required'),c).canExecute,false);
});
test('AI07.07A changed context, new request and clear invalidate pending replies',async()=>{
 const s=createSpecialistBriefSession(),c=ctx({wavLoaded:true,route:'editor'});let b=s.prepare('dsp',c,{approved:true});assert.throws(()=>s.review(reply(b),ctx()),/CONTEXT_CHANGED/);
 b=s.prepare('dsp',c,{approved:true});const next=s.prepare('security',c,{approved:true});assert.throws(()=>s.review(reply(b),c),/REFUSED/);assert.throws(()=>s.review(reply(next),c),/REFUSED/);
 const comparison=await buildLocalComparison(createComparisonFixture(2,1)),cc=ctx({route:'comparison',comparison});b=s.prepare('acoustics',cc,{approved:true});assert.throws(()=>s.review(reply(b,'review-required',['coverage']),ctx({route:'comparison'})),/CONTEXT_CHANGED/);
 b=s.prepare('security',c,{approved:true});s.clear();assert.throws(()=>s.review(reply(b),c),/REFUSED/);
});
