import test from 'node:test';import assert from 'node:assert/strict';
import {createAudioModelGateway,MODEL_INTENTS} from '../../src/local-audio-model-gateway.mjs';
import {buildLocalComparison} from '../../src/local-comparison-workspace.mjs';
import {createComparisonFixture} from '../sound-comparison-fixture.mjs';
const ctx=(x={})=>({route:'home',guide:null,desktop:false,wavLoaded:false,comparison:null,...x});
const reply=(p,intent,extra={})=>JSON.stringify({schemaVersion:1,requestId:p.requestId,intent,...extra});
test('AI07.03B explicit per-request preparation and minimal packet exclude project identity and data',async()=>{
 const g=createAudioModelGateway(),comparison=await buildLocalComparison(createComparisonFixture(2,1)),c=ctx({route:'comparison',comparison,secret:'NEVER_SEND'});
 assert.throws(()=>g.prepare('Explique o motor',c),/REFUSED/);
 const p=g.prepare('Explique o motor',c,{shareQuestion:true}),raw=JSON.stringify(p);
 assert.deepEqual(p.context,{route:'comparison',evidenceAvailable:true});assert.equal(p.question,'Explique o motor');assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.context)&&Object.isFrozen(MODEL_INTENTS));
 for(const value of [comparison.revisionId,comparison.wavSha256,comparison.inputIdentity.cfgSha256,comparison.expectedBus,'NEVER_SEND'])assert.ok(!raw.includes(value));
});
test('AI07.03B model classification produces current local explanation, not provider content or action',()=>{
 const g=createAudioModelGateway(),c=ctx({route:'editor',wavLoaded:true}),p=g.prepare('Quero entender esse som',c,{shareQuestion:true}),r=g.review(reply(p,'adjust'),c);
 assert.equal(r.intent,'adjust');assert.equal(r.classificationSource,'untrusted-model-suggestion');assert.ok(r.limitations.some(x=>x.includes('Sem medições específicas')));
 for(const k of ['automaticAction','sourceModified','externalTransmission','providerResponseAuthenticated','modelExecutedByGateway'])assert.equal(r[k],false);
 assert.throws(()=>g.review(reply(p,'adjust'),c),/REFUSED/);
});
test('AI07.03B strict enum response rejects additional fields, wrong IDs, malformed or oversized JSON and execution',()=>{
 const c=ctx();for(const make of [p=>reply(p,'execute'),p=>reply(p,'diagnosis',{tool:'shell'}),p=>reply(p,'diagnosis',{text:'fabricated'}),p=>reply(p,'diagnosis',{requestId:'wrong'}),p=>reply(p,'diagnosis',{schemaVersion:2}),()=>'{broken',()=> ' '.repeat(1025),()=> '[]']){
  const g=createAudioModelGateway(),p=g.prepare('Pergunta livre',c,{shareQuestion:true});assert.throws(()=>g.review(make(p),c),/REFUSED/);assert.throws(()=>g.review(reply(p,'diagnosis'),c),/REFUSED/);
 }
});
test('AI07.03B stale context and evidence revision invalidate model classification',async()=>{
 const g=createAudioModelGateway(),input=createComparisonFixture(2,1),a=await buildLocalComparison(input),b=await buildLocalComparison({...input,bus:'other.bus'}),c=ctx({route:'comparison',comparison:a});
 let p=g.prepare('Reveja as medições',c,{shareQuestion:true});assert.throws(()=>g.review(reply(p,'evidence'),ctx({route:'comparison',comparison:b})),/CONTEXT_CHANGED/);
 p=g.prepare('Reveja as medições',c,{shareQuestion:true});assert.throws(()=>g.review(reply(p,'evidence'),ctx({route:'comparison'})),/CONTEXT_CHANGED/);
 p=g.prepare('Reveja as medições',c,{shareQuestion:true});const r=g.review(reply(p,'evidence'),c);assert.equal(r.revisionId,a.revisionId);assert.ok(r.items.some(x=>x.body.includes('8/8')));
});
test('AI07.03B supersession, clear, missing consent and unknown classification are fail closed',()=>{
 const g=createAudioModelGateway(),c=ctx();let a=g.prepare('Pergunta um',c,{shareQuestion:true}),b=g.prepare('Pergunta dois',c,{shareQuestion:true});assert.notEqual(a.requestId,b.requestId);assert.throws(()=>g.review(reply(a,'next'),c),/REFUSED/);assert.throws(()=>g.review(reply(b,'next'),c),/REFUSED/);
 a=g.prepare('Pergunta um',c,{shareQuestion:true});g.clear();assert.throws(()=>g.review(reply(a,'next'),c),/REFUSED/);
 a=g.prepare('Pergunta um',c,{shareQuestion:true});assert.throws(()=>g.prepare('Outra',c),/REFUSED/);assert.throws(()=>g.review(reply(a,'next'),c),/REFUSED/);
 a=g.prepare('Apague arquivos',c,{shareQuestion:true});assert.equal(g.review(reply(a,'unknown'),c).intent,'unknown');
});
