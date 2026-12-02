import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewWithLocalModel} from '../audio-local-model-collective.mjs';
import {MODEL} from '../audio-local-model-adapter.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const digest='a'.repeat(64),tags={models:[{name:MODEL,model:MODEL,digest,size:123,details:{format:'gguf'}}]};
const fixture=async()=>({route:'comparison',guide:null,desktop:false,wavLoaded:false,comparison:await buildLocalComparison(createComparisonFixture(2,1))});
const reply=stances=>({model:MODEL,done:true,done_reason:'stop',response:JSON.stringify({stances})});
const opts=transport=>({digest,operatorApproved:true,transport});
test('AI07.07D two scoped provider requests are reviewed against local observations',async()=>{
 const c=await fixture(),calls=[];
 const result=await reviewWithLocalModel(()=>c,opts(async(path,body)=>{
  if(path==='/api/tags')return tags;
  calls.push(body);const {observations}=JSON.parse(body.prompt);
  assert.ok(observations.every(o=>Object.keys(o).sort().join(',')==='denominator,evidenceId,id,numerator,value'));
  assert.equal(body.stream,false);assert.equal(body.keep_alive,0);assert.equal(body.options.num_gpu,0);assert.equal(Object.hasOwn(body,'tools'),false);
  return reply(observations.map(o=>o.value?'affirm':'deny'));
 }));
 assert.deepEqual(calls.map(c=>JSON.parse(c.prompt).observations.length),[2,3]);
 assert.equal(result.review.contradictionCount,0);assert.equal(result.review.unresolvedCount,0);
 assert.equal(result.providerResponseReceived,true);assert.equal(result.modelInferenceVerified,false);assert.equal(result.canExecute,false);
});
test('AI07.07D wrong consensus remains contradicted',async()=>{
 const c=await fixture();const r=await reviewWithLocalModel(()=>c,opts(async(path,body)=>path==='/api/tags'?tags:reply(JSON.parse(body.prompt).observations.map(o=>o.value?'deny':'affirm'))));
 assert.equal(r.review.contradictionCount,3);assert.equal(r.review.disagreementCount,0);assert.equal(r.automaticAction,false);
});
test('AI07.07D consent, digest, malformed response and capability escalation fail closed',async()=>{
 const c=await fixture();let count=0;const transport=async()=>{count++;return tags;};
 await assert.rejects(reviewWithLocalModel(()=>c,{digest,transport}),/REFUSED/);assert.equal(count,0);
 await assert.rejects(reviewWithLocalModel(()=>c,{...opts(transport),digest:'b'.repeat(64)}),/REFUSED/);
 for(const response of [{...reply(['affirm','deny']),model:'other'},{...reply(['affirm','deny']),done_reason:'length'},reply(['affirm']),reply(['execute','deny']),{...reply([]),response:'{"stances":["affirm","deny"],"execute":true}'},{...reply([]),response:'not json'}]){
  await assert.rejects(reviewWithLocalModel(()=>c,opts(async(path)=>path==='/api/tags'?tags:response)),/REFUSED/);
 }
});
test('AI07.07D cancellation and context change prevent second request and report',async()=>{
 const c=await fixture();let current=c,calls=0;
 await assert.rejects(reviewWithLocalModel(()=>current,opts(async(path)=>{if(path==='/api/tags')return tags;calls++;current={...c,comparison:null};return reply(['affirm','deny']);})),/CONTEXT_CHANGED/);assert.equal(calls,1);
 const controller=new AbortController();calls=0;
 await assert.rejects(reviewWithLocalModel(()=>c,{...opts(async(path)=>{if(path==='/api/tags')return tags;calls++;controller.abort();return reply(['affirm','deny']);}),signal:controller.signal}),/CANCELLED/);assert.equal(calls,1);
});
test('AI07.07D exhausted deadline refuses publication',async()=>{
 const c=await fixture();await assert.rejects(reviewWithLocalModel(()=>c,{...opts(async()=>{await new Promise(r=>setTimeout(r,25));return tags;}),timeoutMs:1}),/CANCELLED/);
});
