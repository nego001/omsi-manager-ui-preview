import test from 'node:test';import assert from 'node:assert/strict';
import {auditCollectiveEvaluation} from '../audio-local-model-collective-audit.mjs';
import {evaluateCollectiveModel} from '../audio-local-model-collective-evaluation.mjs';
import {MODEL} from '../audio-local-model-adapter.mjs';
const digest='a'.repeat(64),tags={models:[{name:MODEL,model:MODEL,digest,size:123,details:{format:'gguf'}}]};
const report=async(mode='correct')=>({evaluation:await evaluateCollectiveModel({digest,operatorApproved:true,transport:async(path,body)=>{
 if(mode==='offline')throw Error('offline');if(path==='/api/tags')return tags;
 return {model:MODEL,done:true,done_reason:'stop',response:JSON.stringify({stances:JSON.parse(body.prompt).observations.map(o=>mode==='abstain'?'abstain':o.value?'affirm':'deny')})};
}}),resources:{}});
const audit=p=>auditCollectiveEvaluation(JSON.stringify(p),{digest});
test('AI07.07E.1 replay validates fixture-bound scores without certifying model or resources',async()=>{
 const r=await audit(await report());assert.equal(r.scores.correct,10);assert.equal(r.scoreConsistencyVerified,true);assert.equal(r.providerExecutionAuthenticated,false);assert.equal(r.resourceEvidenceVerified,false);
});
test('AI07.07E.1 score inflation, wrong truth, duplicate role and provenance escalation refused',async()=>{
 const p=await report();
 for(const mutate of [x=>x.evaluation.correct=11,x=>x.evaluation.rows[0].positions[0].expected='deny',x=>x.evaluation.rows[0].positions[1]=x.evaluation.rows[0].positions[0],x=>x.evaluation.modelInferenceVerified=true,x=>x.evaluation.rows[0].calls[0].positions=3]){
  const copy=structuredClone(p);mutate(copy);await assert.rejects(audit(copy),/REFUSED/);
 }
});
test('AI07.07E.1 missing and abstaining positions cannot pass the gate',async()=>{
 for(const mode of ['offline','abstain']){const r=await audit(await report(mode));assert.equal(r.scores.correct,0);assert.equal(r.scores.passesInitialGate,false);assert.equal(r.scores[mode==='offline'?'missing':'abstained'],10);}
});
test('AI07.07E.1 report bytes and expected identity are bounded',async()=>{
 await assert.rejects(auditCollectiveEvaluation(' '.repeat(65537),{digest}),/REFUSED/);
 await assert.rejects(auditCollectiveEvaluation(JSON.stringify(await report()),{digest:'b'.repeat(64)}),/REFUSED/);
});
