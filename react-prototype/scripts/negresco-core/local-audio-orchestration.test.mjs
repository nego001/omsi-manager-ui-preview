import test from 'node:test';import assert from 'node:assert/strict';
import {defineSpecialistWorkflow,createSpecialistOrchestration,runLocalSpecialistWorkflow,SPECIALIST_WORKFLOWS} from '../../src/local-audio-orchestration.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const ctx=(x={})=>({route:'home',guide:null,desktop:false,wavLoaded:false,comparison:null,...x});
const reply=(b,code='review-required')=>JSON.stringify({schemaVersion:1,requestId:b.requestId,specialistId:b.specialistId,task:b.task,code,evidenceIds:b.scope.evidenceRefs.map(r=>r.id)});
test('AI07.07B fixed acyclic graphs and strict task budget require explicit consent',()=>{
 for(const id of SPECIALIST_WORKFLOWS){const s=defineSpecialistWorkflow(id,ctx()),seen=new Set();for(const n of s.nodes){assert.ok(n.dependsOn.every(d=>seen.has(d)));seen.add(n.id);}assert.ok(Object.isFrozen(s.nodes));}
 assert.throws(()=>defineSpecialistWorkflow('audio-review',ctx(),{maxTasks:4}),/REFUSED/);assert.throws(()=>defineSpecialistWorkflow('__proto__',ctx()),/REFUSED/);assert.throws(()=>createSpecialistOrchestration('audio-review',ctx()),/REFUSED/);
});
test('AI07.07B absent comparison blocks downstream tasks, without fabricating evidence',()=>{
 const r=runLocalSpecialistWorkflow('comparison-review',ctx(),{approved:true});
 assert.deepEqual(r.rows.map(x=>x.status),['reviewed','missing-evidence','blocked-dependency','blocked-dependency']);assert.equal(r.reviewedCount,1);assert.equal(r.sharedEvidenceRefs.length,0);assert.equal(r.claimsVerified,false);assert.equal(r.modelExecuted,false);assert.equal(r.canExecute,false);
});
test('AI07.07B current comparison shares only scoped deduplicated references',async()=>{
 const comparison=await buildLocalComparison(createComparisonFixture(2,1)),c=ctx({route:'comparison',comparison}),r=runLocalSpecialistWorkflow('comparison-review',c,{approved:true});
 assert.equal(r.reviewedCount,4);assert.equal(r.blockedCount,0);assert.equal(r.sharedEvidenceRefs.length,4);assert.ok(r.sharedEvidenceRefs.every(x=>x.revisionId===comparison.revisionId));assert.equal(r.sharedEvidenceRefs.find(x=>x.id==='capture-declaration').kind,'declaration');
 assert.equal(r.origin,'deterministic-readiness-review');assert.ok(r.rows.every(x=>x.review.claimVerified===false));
});
test('AI07.07B rejected response, changed context and no-conclusion fail closed or block dependencies',()=>{
 const c=ctx({route:'editor',wavLoaded:true});let s=createSpecialistOrchestration('audio-review',c,{approved:true}),b=s.next(c);assert.equal(b.specialistId,'security');assert.throws(()=>s.next(c),/REFUSED/);s.submit(reply(b,'no-conclusion'),c);assert.equal(s.next(c),null);const r=s.finish(c);assert.equal(r.blockedCount,4);assert.equal(r.rows[1].status,'blocked-dependency');
 s=createSpecialistOrchestration('audio-review',c,{approved:true});b=s.next(c);assert.throws(()=>s.submit(reply(b),ctx()),/CONTEXT_CHANGED/);assert.throws(()=>s.finish(c),/REFUSED/);
 s=createSpecialistOrchestration('audio-review',c,{approved:true});b=s.next(c);assert.throws(()=>s.submit(JSON.stringify({...JSON.parse(reply(b)),execute:true}),c),/REFUSED/);assert.throws(()=>s.next(c),/REFUSED/);
});
