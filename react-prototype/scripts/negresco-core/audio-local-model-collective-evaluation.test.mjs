import test from 'node:test';import assert from 'node:assert/strict';
import {evaluateCollectiveModel} from '../audio-local-model-collective-evaluation.mjs';
import {MODEL} from '../audio-local-model-adapter.mjs';
const digest='a'.repeat(64),tags={models:[{name:MODEL,model:MODEL,digest,size:123,details:{format:'gguf'}}]};
const reply=stances=>({model:MODEL,done:true,done_reason:'stop',response:JSON.stringify({stances})});
const options=transport=>({digest,operatorApproved:true,transport});
test('AI07.07E qualification measures positive and negative actual fixture coverage',async()=>{
 const r=await evaluateCollectiveModel(options(async(path,body)=>path==='/api/tags'?tags:reply(JSON.parse(body.prompt).observations.map(o=>o.value?'affirm':'deny'))));
 assert.equal(r.total,10);assert.equal(r.correct,10);assert.equal(r.baselineCorrect,10);assert.equal(r.passesInitialGate,true);assert.equal(r.modelInferenceVerified,false);
 assert.equal(r.rows[0].positions.find(p=>p.proposition==='declared-bus-complete').expected,'affirm');
 assert.equal(r.rows[1].positions.find(p=>p.proposition==='declared-bus-complete').expected,'deny');
});
test('AI07.07E inaccurate and abstaining responses are scored without promotion',async()=>{
 const r=await evaluateCollectiveModel(options(async(path,body)=>path==='/api/tags'?tags:reply(JSON.parse(body.prompt).observations.map(()=> 'abstain'))));
 assert.equal(r.abstained,10);assert.equal(r.correct,0);assert.equal(r.complete,true);assert.equal(r.passesInitialGate,false);
});
test('AI07.07E failures stay in denominator; consent and cancellation required',async()=>{
 const r=await evaluateCollectiveModel(options(async()=>{throw Error('offline');}));
 assert.equal(r.missing,10);assert.equal(r.accuracy,0);assert.equal(r.complete,false);
 await assert.rejects(evaluateCollectiveModel({digest}),/REFUSED/);
 const c=new AbortController();c.abort();await assert.rejects(evaluateCollectiveModel({...options(async()=>tags),signal:c.signal}),/REFUSED/);
});
